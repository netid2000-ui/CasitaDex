import React, {useState} from 'react';
import {Modal, Pressable, ScrollView, Text, View, useColorScheme} from 'react-native';
import {assembly} from './assembly';

export function ModuleDetails({ink}:{ink:string}){
 const [open,show]=useState(false);
 const dark=useColorScheme()==='dark';
 const color=dark?'#f6faf9':'#132c33';
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel="Module details" testID="fa-module-details"
   onPress={()=>show(true)} style={{minHeight:48,justifyContent:'center'}}>
   <Text style={{color:ink,textAlign:'center',textDecorationLine:'underline'}}>Module details</Text>
  </Pressable>
  <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>show(false)}>
   <View style={{flex:1,backgroundColor:dark?'#10242c':'#f6faf9',paddingHorizontal:20,paddingTop:32}}>
    <Pressable accessibilityRole="button" onPress={()=>show(false)} style={{minHeight:48,justifyContent:'center'}}>
     <Text style={{color,textAlign:'right',fontWeight:'700'}}>Close module details</Text>
    </Pressable>
    <ScrollView contentContainerStyle={{paddingBottom:48}}>
     <Text accessibilityRole="header" style={{color,fontSize:24,fontWeight:'700'}}>{assembly.app} parts</Text>
     <Text selectable style={{color,marginVertical:12}}>{assembly.code} · {assembly.parts.length} source modules</Text>
     {assembly.parts.map(p=><View key={p.id} style={{paddingVertical:12,borderTopWidth:1,borderColor:color}}>
      <Text style={{color,fontSize:17,fontWeight:'600'}}>{p.name}</Text>
      <Text selectable style={{color,marginTop:4}}>{p.id} · {p.version} · {p.platform}</Text>
      <Text selectable style={{color}}>{p.sha256.slice(0,12)}</Text>
     </View>)}
    </ScrollView>
   </View>
  </Modal>
 </>;
}
