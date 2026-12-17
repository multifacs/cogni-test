<script lang="ts">
 let {url,label}:{url:string;label:string}=$props();
 let busy=$state(false), error=$state('');
 async function download(event:MouseEvent){
  event.preventDefault();
  if(busy)return;
  busy=true; error='';
  try{
   const response=await fetch(url);
   if(!response.ok || !response.headers.get('content-type')?.includes('application/pdf'))throw Error();
   const blob=await response.blob();
   const link=document.createElement('a');
   link.href=URL.createObjectURL(blob);
   const name=response.headers.get('content-disposition')?.split("filename*=UTF-8''")[1];
   link.download=name?decodeURIComponent(name):label+'.pdf';
   document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  }catch{error='Не удалось скачать PDF. Попробуйте ещё раз.'}
  finally{busy=false}
 }
</script>
<a href={url} download onclick={download} aria-busy={busy}>Скачать {label} (PDF)</a>
{#if error}<span role="alert">{error}</span>{/if}
<style>
 a[aria-busy=true]::after{content:'';display:inline-block;width:1em;height:1em;margin-inline-start:.5em;vertical-align:middle;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:spin .8s linear infinite}
 @keyframes spin{to{transform:rotate(360deg)}}
</style>
