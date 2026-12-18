import {dependencyStatus} from './dependency';
import React, {useState} from 'react';
import {Modal, Pressable, ScrollView, Text, TextInput, View, useColorScheme} from 'react-native';
import {assembly} from './assembly';

export function ModuleDetails({ink}:{ink:string}){
 const [open,show]=useState(false);
 const [query,setQuery]=useState('');
 const needle=query.trim().toLowerCase();
 const matches=assembly.parts.filter(p=>[p.id,p.name,p.version,p.platform,p.sha256].join(' ').toLowerCase().includes(needle));
 const close=()=>{setQuery('');show(false);};
 const dark=useColorScheme()==='dark';
 const color=dark?'#f6faf9':'#132c33';
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel="Module details" testID="fa-module-details"
   onPress={()=>show(true)} style={{minHeight:48,justifyContent:'center'}}>
   <Text style={{color:ink,textAlign:'center',textDecorationLine:'underline'}}>Module details</Text>
  </Pressable>
  <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
   <View style={{flex:1,backgroundColor:dark?'#10242c':'#f6faf9',paddingHorizontal:20,paddingTop:32}}>
    <Pressable accessibilityRole="button" onPress={close} style={{minHeight:48,justifyContent:'center'}}>
     <Text style={{color,textAlign:'right',fontWeight:'700'}}>Close module details</Text>
    </Pressable>
    <TextInput accessibilityLabel="Find a module" testID="fa-part-search" placeholder="Part number or name"
     placeholderTextColor={dark?'#b2c8ce':'#465961'} autoCorrect={false} autoCapitalize="none"
     value={query} onChangeText={setQuery} clearButtonMode="while-editing"
     style={{color,borderColor:color,borderWidth:1,borderRadius:10,padding:12,minHeight:48}}/>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:48}}>
     <Text accessibilityRole="header" style={{color,fontSize:24,fontWeight:'700'}}>{assembly.app} parts</Text>
     <Text selectable style={{color,marginVertical:12}}>{assembly.code} · {assembly.parts.length} source modules</Text>
     <Text selectable style={{color,marginBottom:10}}>Dependencies · {dependencyStatus(assembly.parts)}</Text>
     {needle.length>0 && <Text accessibilityLiveRegion="polite" style={{color}}>{matches.length===0?'No matching parts':matches.length+' of '+assembly.parts.length}</Text>}
     {matches.map(p=><View key={p.id} style={{paddingVertical:12,borderTopWidth:1,borderColor:color}}>
      <Text style={{color,fontSize:17,fontWeight:'600'}}>{p.name}</Text>
      <Text selectable style={{color,marginTop:4}}>{p.id} · {p.version} · {p.platform}</Text>
      <Text selectable style={{color}}>{p.sha256.slice(0,12)}</Text>
     </View>)}
    </ScrollView>
   </View>
  </Modal>
 </>;
}
