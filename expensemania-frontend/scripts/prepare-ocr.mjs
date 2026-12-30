import {mkdir,copyFile,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
const root='public/ocr';
if(process.env.VITE_EXPERIMENTAL_RECEIPT_IMPORT!=='true'){await rm(root,{recursive:true,force:true});process.exit(0);}
await mkdir(join(root,'core'),{recursive:true});await mkdir(join(root,'lang'),{recursive:true});
await copyFile('node_modules/tesseract.js/dist/worker.min.js',join(root,'worker.min.js'));
for(const f of await readdir('node_modules/tesseract.js-core'))if(/\.wasm(?:\.js)?$/.test(f))await copyFile(join('node_modules/tesseract.js-core',f),join(root,'core',f));
await copyFile('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',join(root,'lang','eng.traineddata.gz'));
