import test from 'node:test';
import assert from 'node:assert/strict';
import {portfolioBrand,portfolioSpacing} from '../src/portfolio-brand.ts';
import {lightColors,darkColors} from '../src/theme.ts';
test('portfolio identity and exact approved slogans',()=>{
 assert.equal(portfolioBrand.publisher,'Designs by FA');
 assert.deepEqual(portfolioBrand.casitaDex,{name:'CasitaDex',slogan:'A little home for what you want to remember.'});
 assert.deepEqual(portfolioBrand.eventCommand,{name:'Event Command',slogan:'A little home for your special occasions.'});
 assert.deepEqual(portfolioBrand.holidayCalendar,{name:'Holiday Calendar',slogan:'A little home for your favorite days.'});
});
test('shared spacing meets minimum targets and contains no data or runtime identity',()=>{
 assert.ok(portfolioSpacing.minTarget>=44);
 for(const value of Object.values(portfolioSpacing)) assert.ok(Number.isFinite(value)&&value>0);
 assert.doesNotMatch(JSON.stringify(portfolioBrand),/bundleIdentifier|com\.designsbyfa|token|credential/i);
});
const luminance=h=>{const c=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722};
const contrast=(a,b)=>{const values=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (values[0]+.05)/(values[1]+.05)};
for(const [mode,c] of Object.entries({light:lightColors,dark:darkColors})){
 test(mode+' Home text and focus contrast against actual semantic surfaces',()=>{
  for(const [fg,bg] of [[c.ink,c.paper],[c.muted,c.paper],[c.ink,c.white],[c.muted,c.white],[c.ink,c.accent]]) assert.ok(contrast(fg,bg)>=4.5);
  assert.ok(contrast(c.focus,c.white)>=3);
 });
}
