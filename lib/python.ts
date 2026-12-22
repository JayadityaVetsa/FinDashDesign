// The page fetches a fixed set of local assets. No application data is exposed
// to the opaque-origin frame other than the explicitly chosen model inputs.
const isolate = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; connect-src 'none'">
<script>
onmessage=({data,source})=>{
 if(source!==parent)return;
 onmessage=null;
 const worker=new Worker(URL.createObjectURL(new Blob([data.boot],{type:'text/javascript'})));
 worker.onmessage=e=>{
   if(typeof e.data==='string') parent.postMessage(e.data.slice(0,12000),'*');
   worker.terminate();
 };
 worker.onerror=e=>parent.postMessage('Python could not start. '+e.message,'*');
 worker.postMessage(data.args);
};
</script>`;

const boot = `
self.onmessage=async({data})=>{
 const {wasm,stdlib,lock,code,inputs}=data;
 let output='';
 function log(line){if(output.length<12000)output+=(line+'\\n').slice(0,12000-output.length)}
 try{
   self.fetch=async url=>{
     if(String(url)==='https://runtime.invalid/pyodide.asm.wasm') return new Response(wasm,{headers:{'Content-Type':'application/wasm'}});
     if(String(url)==='https://runtime.invalid/python_stdlib.zip') return new Response(stdlib);
     throw Error('Network disabled in this cell');
   };
   const runtime=await self.loadPyodide({indexURL:'https://runtime.invalid/',lockFileContents:lock,stdout:log,stderr:log});
   for(const [name,value] of Object.entries(inputs))runtime.globals.set(name,value);
   const result=await runtime.runPythonAsync(code);
   if(result!==undefined)log(String(result));
 }catch(e){log(String(e))}
 self.postMessage(output||'Finished without output.');
};`;

export async function runCell(
  code: string,
  inputs: Record<string, number>,
  signal: AbortSignal,
) {
  const [loader, asm, lock, wasm, stdlib] = await Promise.all(
    [
      "pyodide.js",
      "pyodide.asm.js",
      "pyodide-lock.json",
      "pyodide.asm.wasm",
      "python_stdlib.zip",
    ].map(async (name, i) => {
      const r = await fetch("/runtime/0.29.3/" + name, {
        credentials: "omit",
        signal,
      });
      if (!r.ok) throw Error("Python assets unavailable");
      return i < 3 ? r.text() : r.arrayBuffer();
    }),
  );
  signal.throwIfAborted();
  return new Promise<string>((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.sandbox.add("allow-scripts");
    const clean = () => {
      window.removeEventListener("message", receive);
      signal.removeEventListener("abort", stop);
      frame.remove();
    };
    const stop = () => {
      clean();
      reject(Error("Run stopped or timed out."));
    };
    function receive(event: MessageEvent) {
      if (
        event.source !== frame.contentWindow ||
        event.origin !== "null" ||
        typeof event.data !== "string"
      )
        return;
      clean();
      resolve(event.data.slice(0, 12000));
    }
    signal.addEventListener("abort", stop, { once: true });
    window.addEventListener("message", receive);
    frame.onload = () =>
      frame.contentWindow?.postMessage(
        {
          boot: [loader, asm, boot].join("\n"),
          args: { wasm, stdlib, lock, code, inputs },
        },
        "*",
      );
    frame.srcdoc = isolate;
    document.body.append(frame);
  });
}
