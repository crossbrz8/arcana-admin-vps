/* Stream and cap request bodies before JSON decoding. Do not rely only on Content-Length. */
export class BodyTooLarge extends Error {}
export async function boundedBody(req:Request,max:number):Promise<string>{
 const declared=req.headers.get("content-length");
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>max)){await req.body?.cancel().catch(()=>{});throw new BodyTooLarge();}
 const reader=req.body?.getReader();if(!reader)return "";let total=0;const decoder=new TextDecoder();let result="";
 try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel().catch(()=>{});throw new BodyTooLarge();}result+=decoder.decode(value,{stream:true});}return result+decoder.decode();}
 finally{reader.releaseLock();}
}
