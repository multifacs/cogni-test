<script lang="ts">
 import PdfDownload from "./PdfDownload.svelte";
 let loaded=$state("");
 let {url,label}:{url:string;label:string}=$props();
 const preview=$derived(url+(url.includes('?')?'&':'?')+'inline=1');
</script>
{#if loaded!==preview}<span class="loading" role="status">Загрузка PDF…</span>{/if}
{#key preview}<iframe onload={()=>loaded=preview} title={label} src={preview} style="width:100%;height:65vh;border:1px solid #ccc"></iframe>{/key}
<PdfDownload {url} label={label.toLowerCase()}/>
<style>.loading::before{content:"";display:inline-block;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;width:1em;height:1em;margin-right:.5em;animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}</style>