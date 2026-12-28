import path from 'node:path';
import { describe, it } from 'node:test';

import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';

import { consumerRules } from './index.js';

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});
const root = path.resolve(import.meta.dirname, '../../../../..');
const preview = path.join(root, 'services/exp/src/components/GeneratedAnchor.tsx');
const staticPage = path.join(root, 'services/static/src/app/index.tsx');

function check(name, valid, invalid) {
  tester.run(name, consumerRules[name], {
    valid,
    invalid: invalid.map((example) => ({
      ...(typeof example === 'string' ? { code: example } : example),
      errors: [{ messageId: 'replace' }],
    })),
  });
}

describe('lib/consumer/index', () => {
  check(
    'prefer-ui-primitive',
    [
      '<><Button/><Link/><Image/><Separator/></>',
      '<form><label><Input /></label><Select/><TextArea/></form>',
      '<><input type="file"/><input type="checkbox"/><input type="date"/><input type={kind}/></>',
      '<Text as="input" htmlType="radio"/>',
      '<nav><Text as="time"/></nav>',
      { filename: preview, code: '<a {...attributes}>{text}</a>' },
      "const Tag = 'button'; function View({ Tag }) { return <Tag/> }",
    ],
    [
      '<button/>',
      '<img/>',
      '<hr/>',
      '<a href="/"/>',
      '<input type="submit"/>',
      '<input/>',
      '<input type="email"/>',
      '<textarea/>',
      '<select/>',
      '<Text as="input" htmlType="url"/>',
      '<Text as="textarea"/>',
      '<Text as="select"/>',
      '<Text as="a"/>',
      '<Container as={"button"}/>',
      '<Text as={`img`}/>',
      "const tag = 'a' as const; const alias = tag; <Text as={alias}/>",
      "const Tag = 'button'; <Tag/>",
      { filename: preview, code: '<button/>' },
      {
        filename: path.join(root, 'services/www/src/components/GeneratedAnchor.tsx'),
        code: '<a {...attributes}/>',
      },
    ]
  );

  check(
    'prefer-semantic-ui',
    [
      '<><Header level={2}/><Paragraph/><Table/><List/><Code/></>',
      '<Text as="p" aria-live="polite"/>',
      '<Text as="label"/>',
      '<section><nav/></section>',
      '<List as="ul"/>',
    ],
    [
      '<p/>',
      '<h6/>',
      '<pre/>',
      '<blockquote/>',
      '<ol/>',
      '<table/>',
      '<li/>',
      '<tr/>',
      '<td/>',
      "const level = 'h2'; <Text as={level}/>",
      '<Box as="p"/>',
    ]
  );

  check(
    'prefer-on-press',
    [
      '<Button onPress={save}/>',
      '<Link onPress={open}/>',
      '<Switch onChange={set}/>',
      "import { Button } from 'other'; <Button onClick={save}/>",
    ],
    [
      '<Button onClick={save}/>',
      '<Link onClick={open}/>',
      "import { Button as Save } from '@ermnvldmr/ui'; <Save onClick={save}/>",
      "import * as UI from '@ermnvldmr/ui'; <UI.Link onClick={open}/>",
    ]
  );

  check(
    'no-handrolled-interaction',
    [
      '<form onSubmit={submit}/>',
      '<input onKeyDown={complete}/>',
      '<main onKeyDown={shortcut}/>',
      '<div onKeyDown={shortcut}/>',
      '<div tabIndex={-1}/>',
      '<div onPointerMove={drag}/>',
      '<Button onPress={submit}/>',
      '<Text as="textarea" onChange={update}/>',
    ],
    [
      '<div onClick={submit}/>',
      '<span role="button"/>',
      '<Text onClick={open}/>',
      '<Container as="div" role="link"/>',
      '<div tabIndex={0} onKeyUp={submit}/>',
      '<span role="switch" onKeyDown={toggle}/>',
    ]
  );

  check(
    'prefer-stack',
    [
      '<div className="flex-1"/>',
      '<div className="grid gap-3"/>',
      '<HStack className="flex gap-2"/>',
      '<div aria-live="polite" className="flex flex-col"/>',
      '<div className="hidden sm:flex sm:gap-2"/>',
    ],
    [
      '<div className="flex items-center gap-2"/>',
      '<div className={`flex${active ? " gap-2" : ""}`}/>',
      '<div className={cn("flex flex-col", custom)}/>',
      "const styles = 'flex justify-center'; <div className={styles}/>",
    ]
  );

  check(
    'no-raw-theme-values',
    [
      '<Text className="text-[var(--rb-ring)] bg-primary text-text"/>',
      '<div className="text-[16px] w-[30px]" style={{ color: "var(--rb-text)" }}/>',
      '<Link href="#fff"/>',
      '<Image src="test.svg#abc"/>',
      '<div style={{ color: "currentColor", display: "block" }}/>',
      '<svg style={{fill: "url(#abc)"}}/>',
    ],
    [
      '<Text className="text-[#fff]"/>',
      '<Text className={`inline${active ? " text-red-500" : ""}`}/>',
      '<div style={{color:"rebeccapurple"}}/>',
      '<div style={{backgroundColor:"white"}}/>',
      '<span className="dark:bg-blue-500/40"/>',
      '<div style={{ color: "#123456" }}/>',
      '<div style={{ backgroundColor: "rgb(0 0 0)" }}/>',
      '<Text className={cn(active && "hover:text-red-500")}/>',
      'const colors = "border-black"; <div className={colors}/>',
    ]
  );

  check(
    'no-duplicate-landmarks',
    [
      '<main><header/><article><header/></article></main>',
      '<><nav/><nav/></>',
      'function A(){return <main/>} function B(){return <main/>}',
      '<>{flag ? <main/> : <Container as="main"/>}</>',
      '<IndexLayout><main/></IndexLayout>',
      { filename: staticPage, code: '<IndexLayout><article/></IndexLayout>' },
    ],
    [
      '<main><main/></main>',
      '<>{visible && <main/>}<main/></>',
      '<><main/>{visible && <main/>}</>',
      '<>{wide ? <main/> : <Container as="main"/>}<main/></>',
      '<main>{visible && <section><main/></section>}</main>',
      '<><main/><main/></>',
      '<><main/><div><main/></div></>',
      '<><div><main/></div><section><Container as="main"/></section></>',
      '<main><PageContainer as="main"/></main>',
      '<div role="main"><main/></div>',
      { filename: staticPage, code: '<IndexLayout><main/></IndexLayout>' },
    ]
  );

  check(
    'prefer-ui-props',
    [
      '<HStack align="center" gap={3} className="md:gap-6 gap-x-1"/>',
      '<VStack className="gap-[11px] gap-13"/>',
      '<Container padding={4} className="sm:p-6 rounded-t-lg p-13"/>',
      '<Text className="hover:underline text-sm font-medium"/>',
      '<Text className={`hover:${"underline"}`}/>',
      '<Container className={`sm:${active ? "p-6" : "p-4"}`}/>',
      '<Container className={`sm:p-${active ? 4 : 6}`}/>',
      'const size = active ? "p-4" : "p-6"; <Container className={`sm:${size} lg:${size}`}/>',
      'const size = cn(size, "sm:p-4"); <Container className={size}/>',
      '<Text className={`text-center${modifier}`}/>',
      '<div className="p-4 rounded-lg"/>',
      'import {Stack} from \'another-lib\'; <Stack className="gap-4"/>',
      '<HStack className="flex-row-reverse"/>',
      '<Text className={cn({muted: "underline"})}/>',
      '<Text className={cn({underline: false})}/>',
      '<Text className={cn({[style]: active})}/>',
    ],
    [
      '<Container className="p-4 sm:p-6"/>',
      '<Container className={`relative${active ? " p-4" : ""}`}/>',
      '<Container className="rounded-lg"/>',
      '<Container className="shadow-md"/>',
      '<VStack className="items-center"/>',
      '<HStack className="justify-between"/>',
      '<Stack className="flex-wrap"/>',
      '<Stack className="flex-col"/>',
      '<Text className="font-bold"/>',
      '<Text className={`${active ? "underline " : ""}relative`}/>',
      '<Container className={`p-${4}`}/>',
      '<Container className={`p-${active ? 4 : 6}`}/>',
      'const size = active ? "p-4" : "p-6"; <Container className={`sm:${size} ${size}`}/>',
      'const size = active ? "p-4" : "p-6"; <Container className={`${size} sm:${size}`}/>',
      'const size = active ? "p-4" : "p-6"; <Container className={cn(`sm:${size}`, size)}/>',
      '<Text className={`flex ${active ? "underline" : ""}`}/>',
      '<Text className={cn({underline: true})}/>',
      '<Text className={cn({italic})}/>',
      "const style = 'underline'; <Text className={cn({[style]: active})}/>",
      "const options = {'font-bold': active}; <Text className={cn({...options})}/>",
      '<Text className={cn(selected && "underline")}/>',
      "import {HStack as Row} from '@ermnvldmr/ui'; const gap = 'gap-1.5'; <Row className={gap}/>",
      'import * as UI from \'@ermnvldmr/ui\'; <UI.Text className="text-center"/>',
    ]
  );
});
