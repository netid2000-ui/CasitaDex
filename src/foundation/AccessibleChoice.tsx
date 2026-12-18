import React from 'react';
import {Pressable,Text} from 'react-native';
type Props={label:string;title:string;detail:string;selected:boolean;ready:boolean;
 ink:string;tone:string;testID:string;onSelect:()=>void};
export function AccessibleChoice(p:Props){
 return <Pressable accessible testID={p.testID} accessibilityRole="radio"
  accessibilityLabel={p.label} accessibilityHint={p.detail}
  accessibilityState={{checked:p.selected,disabled:!p.ready}} disabled={!p.ready}
  onPress={()=>{if(p.ready&&!p.selected)p.onSelect();}}
  style={{minHeight:52,borderRadius:16,padding:10,gap:4,backgroundColor:p.selected?p.tone:'transparent'}}>
  <Text allowFontScaling style={{color:p.ink,fontSize:16,fontWeight:p.selected?'700':'500'}}>{p.selected?'✓ ':''}{p.title}</Text>
  <Text allowFontScaling style={{color:p.ink,fontSize:13}}>{p.detail}</Text>
 </Pressable>;
}
