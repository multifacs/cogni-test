import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {eq} from 'drizzle-orm';
import {error} from '@sveltejs/kit';
import {db} from './db';
import {gtoDocumentPdf} from './db/schema';
import {makeDocument,templateBytes} from './gto-documents';
import type {Report,TemplateKind} from '$lib/gto/scoring';

const run=promisify(execFile);
const pending=new Map<string,Promise<Buffer>>();
let queue:Promise<void>=Promise.resolve();
async function render(report:Report,kind:TemplateKind,key:string){
 const where=eq(gtoDocumentPdf.hash,key);
 const cached=await db.query.gtoDocumentPdf.findFirst({where});
 if(cached)return Buffer.from(cached.content,'base64');
 const directory=await mkdtemp(join(tmpdir(),'gto-pdf-'));
 try{
  const input=join(directory,'document.docx'),output=join(directory,'document.pdf');
  await writeFile(input,await makeDocument(report,kind));
  const options={timeout:90000,windowsHide:true};
  if(process.platform==='win32'){
   await run('python',[join(process.cwd(),'src/lib/server/gto-templates/export-pdf.py'),input,output],options);
  }else{
   await run('soffice',['-env:UserInstallation='+pathToFileURL(join(directory,'profile')).href,'--headless','--convert-to','pdf:writer_pdf_Export','--outdir',directory,input],options);
  }
  const bytes=await readFile(output);
  if(bytes.subarray(0,5).toString()!=='%PDF-')throw Error('Некорректный PDF');
  const inserted=await db.insert(gtoDocumentPdf).values({hash:key,content:bytes.toString('base64')}).onConflictDoNothing().returning({hash:gtoDocumentPdf.hash});
  if(!inserted.length){const winner=await db.query.gtoDocumentPdf.findFirst({where});if(winner)return Buffer.from(winner.content,'base64')}
  return bytes;
 }finally{await rm(directory,{force:true,recursive:true})}
}

export async function pdfDocument(report:Report,kind:TemplateKind,inline:boolean){
 const template=report.designs?.[kind]??createHash('sha256').update(await templateBytes(kind)).digest('hex');
 const key=createHash('sha256').update(JSON.stringify([kind==='norms'?'gto-norms-v2':'gto-pdf-v1',kind,template,report])).digest('hex');
 let task=pending.get(key);
 if(!task){
  task=queue.then(()=>render(report,kind,key)).finally(()=>pending.delete(key));
  queue=task.then(()=>{},()=>{});
  pending.set(key,task);
 }
 let bytes:Buffer;
 try{bytes=await task}catch(cause){console.error('GTO PDF conversion failed',cause);error(503,'Не удалось подготовить PDF. Повторите попытку.')}
 const name=(kind==='norms'?'Нормативы':'Сертификат')+' '+report.firstname+'.pdf';
 return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'application/pdf','Content-Disposition':(inline?'inline':'attachment')+"; filename*=UTF-8''"+encodeURIComponent(name),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
