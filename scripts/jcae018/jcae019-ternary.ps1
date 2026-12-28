$ErrorActionPreference='Stop'
$model='K:/JarBees/models/JCAE-019/Ternary-Bonsai-8B-PQ2_0.gguf'
if ((Get-FileHash $model).Hash -ne '1376f942aa90e60f7b570c1d81b3916fea1315ff85aa1c4d19006af68fb4b922'){throw 'Unexpected model hash'}
$env:PATH="$PWD\storage\loyal\cuda\bin;$env:PATH"
$env:JCAE018_LLAMA_URL='http://127.0.0.1:18528'
if(Get-NetTCPConnection -LocalPort 18528 -State Listen -ErrorAction SilentlyContinue){throw 'port busy'}
$server=Start-Process -FilePath C:/AI/bonsai25/runtime/llama-server.exe -ArgumentList @('-m',$model,'--alias','ternary8','--host','127.0.0.1','--port','18528','-c','4096','-ngl','99','--parallel','1','--jinja') -WindowStyle Hidden -PassThru -RedirectStandardError storage/loyal/019-server.log
try {
  for($i=0;$i -lt 90;$i++){
    if($server.HasExited){throw 'Server failed'}
    try {if ((Invoke-RestMethod "$env:JCAE018_LLAMA_URL/health" -TimeoutSec 2).status -eq 'ok'){break}} catch {}
    Start-Sleep -Milliseconds 700
  }
  if($i -eq 90){throw 'health timeout'}
  node scripts/jcae018/jcae019.cjs ternary8
  if ($LASTEXITCODE -ne 0){throw 'benchmark failed'}
}finally{if(!$server.HasExited){Stop-Process -InputObject $server}}
