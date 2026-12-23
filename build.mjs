import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
const pkg = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'))
const banner = 'window.__ModuleLoader__.load({id:' + JSON.stringify(pkg.name) + ',factory(require){const module={exports:{}};const exports=module.exports;'
await build({entryPoints:['src/client.jsx'],bundle:true,platform:'browser',target:'es2022',format:'cjs',external:['react'],loader:{'.jsx':'jsx'},outfile:'client.js',legalComments:'none',banner:{js:banner},footer:{js:'return module.exports;}});'}})
