const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:+process.argv[3]||1300,height:+process.argv[4]||900},deviceScaleFactor:+process.argv[6]||1});
await p.goto('file://'+process.argv[2]);await p.waitForTimeout(800);await p.screenshot({path:process.argv[5]||'/tmp/shot.png',fullPage:true});await b.close();})();
