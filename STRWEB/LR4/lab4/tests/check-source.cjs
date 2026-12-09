// Syntax/JSX verification with the TypeScript compiler bundled in VS Code.
// Pass its absolute typescript.js path, or install typescript and omit the argument.
const fs=require('node:fs');
const path=require('node:path');
const ts=require(process.argv[2]||'typescript');
let failed=false;
for(const file of ['src/main.jsx','src/api.js','vite.config.js',...fs.readdirSync('server').filter(f=>f.endsWith('.js')).map(f=>'server/'+f),...fs.readdirSync('tests').filter(f=>f.endsWith('.js')).map(f=>'tests/'+f)]){
 const source=fs.readFileSync(file,'utf8');
 const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('jsx')?ts.ScriptKind.JSX:ts.ScriptKind.JS);
 const diagnostics=ast.parseDiagnostics||[];
 for(const diagnostic of diagnostics){failed=true;console.error(file,ts.flattenDiagnosticMessageText(diagnostic.messageText,'\n'));}
 const output=ts.transpileModule(source,{fileName:file,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext},reportDiagnostics:true});
 for(const diagnostic of output.diagnostics||[]){if(diagnostic.category===ts.DiagnosticCategory.Error){failed=true;console.error(file,ts.flattenDiagnosticMessageText(diagnostic.messageText,'\n'));}}
 for(const match of source.matchAll(/from\s+['"]([^'"]+)['"]/g)){
  const target=match[1];if(!target.startsWith('.'))continue;
  const resolved=path.resolve(path.dirname(file),target);
  if(!['','.js','.jsx'].some(extension=>fs.existsSync(resolved+extension))){failed=true;console.error(file,'Missing relative import:',target);}
 }
 console.log(`${diagnostics.length?'FAIL':'OK'} ${file}`);
}
process.exitCode=failed?1:0;
