import React from 'react';
import {Text,View} from 'react-native';
import {AppearanceChoices} from '../foundation/AppearanceChoices';
import {useMaterialAppearance} from './material-appearance';
import {ThemeMaterial} from './theme-material';
export function MaterialPreferencePanel({dark,surface,accent,ink,muted}:{dark:boolean;surface:string;accent:string;ink:string;muted:string}){
 const {appearance,setAppearance,ready,error}=useMaterialAppearance();
 return <View style={{gap:8,paddingVertical:6}}>
 <Text accessibilityRole="header" style={{color:ink,fontSize:18,fontWeight:'700'}}>Material appearance</Text>
 <Text style={{color:muted}}>Choose the visual intensity on this device. Reduce Transparency and large text retain readable controls.</Text>
 <ThemeMaterial dark={dark} surface={surface} accent={accent} ink={ink} testID="material-appearance-options" style={{borderRadius:22,padding:6,gap:4}}>
 <AppearanceChoices {...{appearance,setAppearance,ready,surface,accent,ink}}/>
 </ThemeMaterial>{error?<Text accessibilityRole="alert" style={{color:ink}}>{error}</Text>:null}</View>;
}
