import hashlib
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import docker
import provenance


SHA = 'a' * 40
MANIFEST = b'{"schemaVersion":2,"mediaType":"application/vnd.docker.distribution.manifest.v2+json"}'
DIGEST = 'sha256:' + hashlib.sha256(MANIFEST).hexdigest()


class PromotionTests(unittest.TestCase):
    def test_promotes_original_manifest_without_wrapping_it_in_an_index(self):
        requests = []

        def registry(request, timeout):
            requests.append(request)
            if request.full_url.startswith(provenance.SERVER + '/v2/token?'):
                return io.BytesIO(b'{"token":"test"}')
            self.assertEqual(request.get_header('Authorization'), 'Bearer test')
            if request.get_method() == 'PUT':
                self.assertEqual(request.data, MANIFEST)
                self.assertEqual(request.get_header('Content-type'), json.loads(MANIFEST)['mediaType'])
            return io.BytesIO(MANIFEST)

        with patch('urllib.request.OpenerDirector.open', side_effect=registry):
            docker.promote(provenance.IMAGE, DIGEST, '2026.12.2', 'deytenit', 'secret')
        self.assertEqual(
            [(r.get_method(), r.full_url.split('/')[-1]) for r in requests[1:]],
            [('GET', DIGEST), ('PUT', '2026.12.2'), ('GET', '2026.12.2'),
             ('PUT', 'latest'), ('GET', 'latest')],
        )

    def test_rejects_an_unexpected_digest_before_updating_latest(self):
        responses = [io.BytesIO(b'{"token":"test"}'), io.BytesIO(MANIFEST),
                     io.BytesIO(), io.BytesIO(b'changed')]
        with patch('urllib.request.OpenerDirector.open', side_effect=responses):
            with self.assertRaisesRegex(ValueError, 'digest'):
                docker.promote(provenance.IMAGE, DIGEST, '2026.12.2', 'deytenit', 'secret')

    def test_default_selects_the_latest_successful_build(self):
        runs = [{'id': 491, 'status': 'completed', 'conclusion': 'failure'},
                {'id': 490, 'status': 'completed', 'conclusion': 'success'}]
        manifest = dict(sha=SHA, digest=DIGEST, run_id='490', repository=provenance.REPO)
        with patch.object(provenance, 'api', return_value={'workflow_runs': runs}), \
             patch.object(provenance, 'artifact_manifest', return_value=manifest):
            self.assertEqual(provenance.select_build('', '', ''), ('490', SHA, DIGEST))

    def test_explicit_run_id_selects_that_build_and_checks_optional_pins(self):
        manifest = dict(sha=SHA, digest=DIGEST, run_id='490', repository=provenance.REPO)
        with patch.object(provenance, 'artifact_manifest', return_value=manifest) as artifact:
            self.assertEqual(provenance.select_build('490', '', ''), ('490', SHA, DIGEST))
            artifact.assert_called_once_with('490')
            with self.assertRaisesRegex(ValueError, 'does not attest'):
                provenance.select_build('490', 'b' * 40, '')


class DeployTests(unittest.TestCase):
    def setUp(self):
        dispatch = dict(event='workflow_dispatch', head_branch='next', actor={'login': 'deytenit'})
        success = dict(status='completed', conclusion='success')
        self.release = dict(**dispatch, **success, path='workflow_dispatch-services-www-release.yml@refs/heads/next')
        self.responses = {
            '/actions/runs/492': dispatch,
            '/branches/next': {'protected': True},
            '/actions/runs/491': self.release,
            '/actions/runs/490': dict(**success, event='push', head_branch='next', head_sha=SHA,
                                      repository={'full_name': provenance.REPO},
                                      path='push-services-www-ci-build.yml@refs/heads/next'),
        }
        build = dict(sha=SHA, digest=DIGEST, run_id='490', repository=provenance.REPO)
        self.artifacts = {'490': build, '491': dict(build, release_tag='services/www/2026.12.2')}

    def deploy(self):
        labels = {'org.opencontainers.image.revision': SHA, 'com.ermnvldmr.ci.run': '490'}
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp) / 'outputs'
            with patch.dict(os.environ, GITHUB_RUN_ID='492', GITHUB_OUTPUT=str(output),
                            IS_DEPLOY='true', RELEASE_RUN_ID='491', clear=True), \
                 patch.object(provenance, 'api', side_effect=self.responses.__getitem__), \
                 patch.object(provenance, 'artifact_manifest', side_effect=lambda run, *args: self.artifacts[run]), \
                 patch('subprocess.run'), \
                 patch('subprocess.check_output', return_value=json.dumps([{'Config': {'Labels': labels}}])):
                provenance.main()
            return dict(line.split('=', 1) for line in output.read_text().splitlines())

    def test_deploy_uses_only_the_approved_build(self):
        result = self.deploy()
        self.assertEqual(result['tested_digest'], DIGEST)
        self.assertEqual(result['release_tag'], 'services/www/2026.12.2')
        self.assertEqual(result['short_sha'], 'sha-' + SHA[:7])

    def test_failed_release_cannot_deploy(self):
        self.release['conclusion'] = 'failure'
        with self.assertRaisesRegex(ValueError, 'approved release required'):
            self.deploy()

    def test_release_cannot_substitute_another_digest(self):
        self.artifacts['491']['digest'] = 'sha256:' + 'b' * 64
        with self.assertRaisesRegex(ValueError, 'does not attest'):
            self.deploy()


if __name__ == '__main__':
    unittest.main()
