import React from "react";
import {Image,Pressable,Text,View} from "react-native";
import type {HomeActionKind} from "./HomeActionCard";
import {useTheme,Copy} from "../ui";
import {useData} from "../state";
import {editorialFonts} from "../theme";
export type FigmaHomeProps={showFirstMemoryPrompt?:boolean;draftPending:boolean;actionBusy?:boolean;onAction:(kind:HomeActionKind)=>void;onSettings:()=>void;onFind:()=>void};
export function FigmaHome({onAction,onFind,showFirstMemoryPrompt,actionBusy=false}:FigmaHomeProps){
 const {colors}=useTheme(),{large}=useData();const scale=large?1.6:1;
 return <View style={{flexGrow:1,backgroundColor:colors.paper,paddingHorizontal:18,paddingBottom:24,gap:16}}>
 <Text accessibilityRole="header" style={{fontFamily:editorialFonts.heading,fontSize:51*scale,color:colors.ink}}>Find a memory</Text>
 <Pressable accessibilityRole="button" accessibilityLabel="Search Memories" accessibilityState={{disabled:actionBusy}} disabled={actionBusy} onPress={onFind} style={({pressed})=>({minHeight:50,paddingHorizontal:16,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:10,borderWidth:1,borderColor:colors.focus,borderRadius:12,opacity:actionBusy?0.55:1,backgroundColor:pressed?colors.accent:colors.paper})}><Text accessible={false} style={{color:colors.ink,fontSize:20}}>⌕</Text><Text style={{flex:1,color:colors.ink,fontSize:18*scale,fontWeight:"600",fontFamily:editorialFonts.body}}>Search Memories</Text><Text accessible={false} style={{color:colors.ink,fontSize:22}}>›</Text></Pressable>
 {showFirstMemoryPrompt?<View style={{gap:4}}><Copy accessibilityRole="header">What’s one thing you always have to look up?</Copy><Copy kind="small">A filter size, a paint color, or where you put the spare key.</Copy></View>:null}
 <View>{([{kind:"memory",label:"Add Memory",icon:"＋"},{kind:"photo",label:"Add Photo Memory",icon:"▧"},{kind:"reminder",label:"Add Reminder",icon:"▣"}] as const).map(a=><Pressable key={a.kind} accessibilityRole="button" accessibilityLabel={a.label} accessibilityState={{disabled:actionBusy,busy:actionBusy}} disabled={actionBusy} onPress={()=>onAction(a.kind)} style={{minHeight:49,paddingVertical:10,borderTopWidth:1,borderBottomWidth:a.kind==="reminder"?1:0,borderColor:colors.separator,opacity:actionBusy?0.55:1,flexDirection:"row",alignItems:"center",gap:12}}><Text style={{fontSize:19,color:colors.ink}}>{a.icon}</Text><Text style={{flex:1,fontFamily:editorialFonts.heading,fontSize:22*scale,color:colors.ink}}>{a.label}</Text><Text style={{fontSize:22,color:colors.ink}}>›</Text></Pressable>)}</View>
 <View style={{flexGrow:1,minHeight:240,paddingVertical:24,gap:16,alignItems:"center",justifyContent:"center"}}><Image accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" source={require("../../assets/approved-hero/home-botanical.png")} resizeMode="contain" style={{width:"100%",maxWidth:350,height:160}}/><Copy style={{textAlign:"center",maxWidth:350}}>{"Your little home\nfor what you want to remember."}</Copy></View>
 </View>;
}
