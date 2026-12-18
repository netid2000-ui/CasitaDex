import React from 'react';
import {View} from 'react-native';
import {AccessibleChoice} from './AccessibleChoice';
import {MATERIAL_APPEARANCES,materialTokens,type MaterialAppearance} from './material';
const descriptions={subtle:'Quiet tint and restrained depth.',enhanced:'Richer color and visible translucent edges.',expressive:'Bold personalized color and stronger glass accents.'};
type Props={surface:string;accent:string;ink:string;appearance:MaterialAppearance;ready:boolean;setAppearance:(mode:MaterialAppearance)=>void};
export function AppearanceChoices(p:Props){
 return <View accessibilityRole="radiogroup" accessibilityLabel="Material appearance">
 {MATERIAL_APPEARANCES.map(mode=>{
  const label=mode[0].toUpperCase()+mode.slice(1);
  return <AccessibleChoice key={mode} testID={'material-choice-'+mode}
   label={label+' material appearance'} title={label+(mode==='enhanced'?' · Recommended':'')}
   detail={descriptions[mode]} selected={p.appearance===mode} ready={p.ready}
   onSelect={()=>p.setAppearance(mode)} ink={p.ink} tone={materialTokens(p.surface,p.accent,p.ink,mode).tone}/>;
 })}
 </View>;
}
