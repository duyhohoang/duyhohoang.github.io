import {test,expect} from '@playwright/test';

test('IoT Node PCB preview stays private while its interactive BOM remains available',async({page})=>{
 const requests:string[]=[];page.on('request',request=>requests.push(request.url()));
 await page.goto('/projects/esp32-devkit/');
 await expect(page.getByRole('tab',{name:'Preview',exact:true})).toHaveCount(0);
 expect(requests.some(url=>new URL(url).pathname.endsWith('/kicanvas.js')||url.endsWith('/MP1.kicad_pcb'))).toBe(false);
 await page.getByRole('tab',{name:'BOM',exact:true}).click();
 const bom=page.frameLocator('.interactive-bom iframe');
 await expect(bom.locator('#title')).toHaveText('MP1');
});
