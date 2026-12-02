import React from "react";
import {Image,Pressable,Text,View,useWindowDimensions} from "react-native";
import type {HomeActionKind} from "./HomeActionCard";
import {useTheme,Copy} from "../ui";
import {useData} from "../state";
import {editorialFonts} from "../theme";
import {portfolioBrand,portfolioSpacing} from "../portfolio-brand";
import {homeDisplayAdaptiveLayout} from "../home-display-adaptive-layout";

export type FigmaHomeProps={showFirstMemoryPrompt?:boolean;draftPending:boolean;actionBusy?:boolean;onAction:(kind:HomeActionKind)=>void;onSettings:()=>void;onFind:()=>void};

export function FigmaHome({onAction,onFind,showFirstMemoryPrompt,actionBusy=false}:FigmaHomeProps){
 const {colors}=useTheme(),{large}=useData();
 const {fontScale}=useWindowDimensions();
 const layout=homeDisplayAdaptiveLayout(fontScale,large);
 const scale=layout.supportScale;
 const actions=[{kind:"memory",label:"Add Memory",icon:"＋"},{kind:"photo",label:"Add Photo Memory",icon:"▧"},{kind:"reminder",label:"Add Reminder",icon:"▣"}] as const;

 const slogan=<Text style={{fontFamily:editorialFonts.body,fontSize:14*scale,lineHeight:20*scale,color:colors.muted}}>{portfolioBrand.casitaDex.slogan}</Text>;

 return (
  <View style={{flexGrow:1,backgroundColor:colors.paper,paddingHorizontal:portfolioSpacing.screen,paddingBottom:24,gap:portfolioSpacing.section}}>
   <View style={{gap:6}}>
    {!layout.sloganBelowSearch?slogan:null}
    <Text accessibilityRole="header" style={{fontFamily:editorialFonts.heading,fontSize:layout.titleFontSize,lineHeight:layout.titleLineHeight,color:colors.ink}}>Find a memory</Text>
   </View>

   <Pressable
    accessibilityRole="button"
    accessibilityLabel="Search Memories"
    accessibilityState={{disabled:actionBusy,busy:actionBusy}}
    disabled={actionBusy}
    onPress={onFind}
    style={({pressed})=>({minHeight:50,paddingHorizontal:16,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:12,borderWidth:2,borderColor:colors.focus,borderRadius:portfolioSpacing.controlRadius,opacity:actionBusy?0.55:1,backgroundColor:pressed?colors.accent:colors.white})}
   >
    {!layout.compactDecorations?<Text accessible={false} style={{color:colors.focus,fontSize:20*scale}}>⌕</Text>:null}
    <Text style={{flex:1,flexShrink:1,color:colors.ink,fontSize:18*scale,fontWeight:"600",fontFamily:editorialFonts.body}}>Search Memories</Text>
    {!layout.compactDecorations?<Text accessible={false} allowFontScaling={!layout.compactDecorations} style={{color:colors.focus,fontSize:22*scale,fontWeight:"600"}}>›</Text>:null}
   </Pressable>

   {layout.sloganBelowSearch?slogan:null}

   {showFirstMemoryPrompt?(
    <View style={{gap:4,paddingVertical:4}}>
     <Copy accessibilityRole="header">What’s one thing you always have to look up?</Copy>
     <Copy kind="small">A filter size, a paint color, or where you put the spare key.</Copy>
    </View>
   ):null}

   <View style={{gap:portfolioSpacing.row}}>
    {actions.map(a=>(
     <Pressable
      key={a.kind}
      accessibilityRole="button"
      accessibilityLabel={a.label}
      accessibilityState={{disabled:actionBusy,busy:actionBusy}}
      disabled={actionBusy}
      onPress={()=>onAction(a.kind)}
      style={({pressed})=>({minHeight:52,paddingHorizontal:16,paddingVertical:12,borderWidth:1,borderColor:colors.separator,borderRadius:portfolioSpacing.controlRadius,backgroundColor:pressed?colors.accent:colors.white,opacity:actionBusy?0.55:1,flexDirection:"row",alignItems:"center",gap:12})}
     >
      {!layout.compactDecorations?<Text accessible={false} style={{fontSize:19*scale,color:colors.ink}}>{a.icon}</Text>:null}
      <Text style={{flex:1,flexShrink:1,fontFamily:editorialFonts.heading,fontSize:layout.actionFontSize,lineHeight:layout.actionLineHeight,color:colors.ink}}>{a.label}</Text>
      <Text accessible={false} allowFontScaling={!layout.compactDecorations} style={{fontSize:22*scale,color:colors.muted,paddingLeft:4}}>›</Text>
     </Pressable>
    ))}
   </View>

   <View style={{flexGrow:1,paddingVertical:12,alignItems:"center",justifyContent:"center"}}>
    <Image
     accessible={false}
     accessibilityElementsHidden
     importantForAccessibility="no-hide-descendants"
     source={require("../../assets/approved-hero/home-botanical.png")}
     resizeMode="contain"
     style={{width:"100%",maxWidth:240,height:84,maxHeight:90}}
    />
    <Text style={{fontFamily:editorialFonts.body,fontSize:12*scale,color:colors.muted,textAlign:"center"}}>{portfolioBrand.publisher}</Text>
   </View>
  </View>
 );
}
