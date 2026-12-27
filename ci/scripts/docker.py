import base64
import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path


def lines(value):
    return [line.strip() for line in value.splitlines() if line.strip()]


def output(name, value):
    with open(os.environ['GITHUB_OUTPUT'], 'a') as stream:
        stream.write(f'{name}<<GITEA_VALUE\n{value}\nGITEA_VALUE\n')


def metadata(images, rules, sha):
    result = []
    for rule in lines(rules):
        fields = dict(part.split('=', 1) for part in rule.split(',') if '=' in part)
        if fields.get('enable', 'true').lower() == 'false':
            continue
        kind = fields.get('type')
        if kind == 'sha':
            tag = 'sha-' + sha[:7]
        elif kind == 'raw':
            tag = fields['value']
        else:
            raise ValueError('Unsupported metadata rule')
        if not re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}', tag):
            raise ValueError('Invalid image tag')
        result.extend(image.lower() + ':' + tag for image in lines(images))
    return result


def source_url():
    server = os.environ.get('GITHUB_SERVER_URL', '').rstrip('/')
    repo = os.environ.get('GITHUB_REPOSITORY', '').strip('/')
    if server and repo:
        return f'{server}/{repo}'
    return ''


def promote(image, digest, version, user, password):
    registry, repository = image.split('/', 1)
    if registry != 'git.ermnvldmr.com' or not re.fullmatch(r'[a-z0-9._/-]+', repository):
        raise ValueError('Unexpected registry image')
    if not re.fullmatch(r'sha256:[a-f0-9]{64}', digest) or not re.fullmatch(r'\d{4}\.\d{2}\.\d+', version):
        raise ValueError('Expected an image digest and calendar version')

    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args):
            raise ValueError('Unexpected registry redirect')

    base = f'https://{registry}/v2/'
    opener = urllib.request.build_opener(NoRedirect)
    auth = base64.b64encode(f'{user}:{password}'.encode()).decode()
    request = urllib.request.Request(
        base + f'token?service=container_registry&scope=repository:{repository}:pull,push',
        headers={'Authorization': 'Basic ' + auth},
    )
    with opener.open(request, timeout=30) as response:
        token = json.load(response)['token']

    # Older Buildx versions wrap a single manifest in an index, changing its digest.
    url = base + repository + '/manifests/'
    headers = {'Authorization': 'Bearer ' + token}

    def read_manifest(ref):
        request = urllib.request.Request(url + ref, headers=headers, method='GET')
        with opener.open(request, timeout=30) as response:
            data = response.read()
        if 'sha256:' + hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f'Unexpected image digest for {ref}')
        return data

    manifest = read_manifest(digest)
    media_type = json.loads(manifest)['mediaType']
    for tag in (version, 'latest'):
        request = urllib.request.Request(url + tag, data=manifest, method='PUT', headers=headers)
        request.add_header('Content-Type', media_type)
        with opener.open(request, timeout=30):
            pass
        read_manifest(tag)
        print(f'Verified {image}:{tag} at {digest}')


def main():
    mode = sys.argv[1]
    if mode == 'login':
        subprocess.run(['docker', 'login', os.environ['REGISTRY'], '--username', os.environ['REGISTRY_USER'], '--password-stdin'], input=os.environ['REGISTRY_TOKEN'], text=True, check=True)
    elif mode == 'promote':
        promote(os.environ['IMAGE'], os.environ['TESTED_DIGEST'], os.environ['VERSION'],
                os.environ['REGISTRY_USER'], os.environ['REGISTRY_TOKEN'])
    elif mode == 'metadata':
        output('tags', '\n'.join(metadata(os.environ['IMAGES'], os.environ['TAG_RULES'], os.environ['SOURCE_SHA'])))
        labels = ['org.opencontainers.image.revision=' + os.environ['SOURCE_SHA']]
        repo_url = source_url()
        if repo_url:
            labels.append('org.opencontainers.image.source=' + repo_url)
        output('labels', '\n'.join(labels))
    elif mode == 'build':
        command = ['docker', 'buildx', 'build', '--metadata-file', '/tmp/image-metadata.json']
        for env, flag in [('TAGS', '--tag'), ('LABELS', '--label'), ('BUILD_ARGS', '--build-arg')]:
            for value in lines(os.environ.get(env, '')):
                command.extend([flag, value])
        command += ['--label', 'org.opencontainers.image.revision=' + os.environ['SOURCE_SHA'], '--label', 'com.ermnvldmr.ci.run=' + os.environ['RUN_ID']]
        repo_url = source_url()
        if repo_url:
            command += ['--label', 'org.opencontainers.image.source=' + repo_url]
        if os.environ.get('PLATFORMS'):
            command += ['--platform', os.environ['PLATFORMS']]
        if os.environ.get('DOCKERFILE'):
            command += ['--file', os.environ['DOCKERFILE']]
        if os.environ.get('PUSH', 'false').lower() == 'true':
            command.append('--push')
        command.append(os.environ.get('CONTEXT', '.'))
        subprocess.run(command, check=True)
        output('digest', json.loads(Path('/tmp/image-metadata.json').read_text())['containerimage.digest'])
    else:
        raise ValueError('Unknown docker operation')


if __name__ == '__main__':
    main()
