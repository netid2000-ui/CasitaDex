import React,{useEffect,useState,useSyncExternalStore} from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {useData} from '../state';
import {useFigmaTheme} from '../figma-first/tokens';
import {appleSandbox,playCatalogEnabled,localPlusCheckout,localPlusPrice,plusPurchases} from '../plus-purchase-runtime';
import {plusEntitlements,memoryLimitEnforcementEnabled} from '../plus-entitlement-runtime';
import {plusPurchaseMessage} from '../plus-purchase-message';

export default function Plus(){
 const fg=useFigmaTheme(),{large}=useData();
 const {origin}=useLocalSearchParams<{origin?:string}>();
 const destination=origin==='draft'?'Add Memory':origin==='backup'?'Backup & restore':'Settings';
 const leave=()=>{if(router.canGoBack())router.back();else router.replace(origin==='draft'?'/add':origin==='backup'?'/settings-manage?action=backup':'/more');};
 const ownership=useSyncExternalStore(plusEntitlements.subscribe,plusEntitlements.getSnapshot,plusEntitlements.getSnapshot);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[price,setPrice]=useState<string|null>(null);
 const [priceFailed,setPriceFailed]=useState(false);
 const [priceAttempt,setPriceAttempt]=useState(0);
 useEffect(()=>{
  if(!localPlusCheckout&&!playCatalogEnabled)return;
  let active=true;
  async function loadPrice(){
   try {
    const value=await localPlusPrice();
    if(active){setPrice(value);setPriceFailed(!value);}
   } catch {
    if(active)setPriceFailed(true);
   }
  }
  void loadPrice();
  return ()=>{active=false;};
 },[priceAttempt]);
 const scale=large?1.6:1;
 const text={color:fg.headingInk,fontSize:16*scale};
 const button={minHeight:48,padding:12,borderRadius:12,borderWidth:1,borderColor:fg.secondaryInk,justifyContent:'center' as const};
 const owned=ownership.entitlement==='plus';
 useEffect(()=>{
  let previous=plusEntitlements.getSnapshot().entitlement;
  return plusEntitlements.subscribe(()=>{
   const current=plusEntitlements.getSnapshot().entitlement;
   if(current!==previous){previous=current;setMessage(current==='plus'?'Plus is active.':'Plus is no longer active.');}
  });
 },[]);
 const purchaseDisabled=!localPlusCheckout||!price||busy||owned||ownership.status!=='ready';
 async function run(operation:'purchase'|'restore'){
  if(busy)return;
  setBusy(true);setMessage(operation==='purchase'?'Opening test purchase…':'Restoring purchases…');
  try{
   const result=await plusPurchases[operation]();
   await plusEntitlements.refresh();
   setMessage(result.result==='verified'&&plusEntitlements.getSnapshot().entitlement==='plus'?'Plus is active.':plusPurchaseMessage(result.result));
  }finally{setBusy(false);}
 }
 return <View style={{flex:1,backgroundColor:fg.page}}>
  <View style={{padding:12,gap:8,borderBottomWidth:1,borderBottomColor:fg.secondaryInk}}>
   <Pressable accessibilityRole="button" accessibilityLabel={`Back to ${destination}`} onPress={leave} style={button}><Text style={text}>{`‹ ${destination}`}</Text></Pressable>
   <Pressable testID="plus-purchase" accessibilityRole="button" accessibilityState={{disabled:purchaseDisabled,busy}} disabled={purchaseDisabled} onPress={()=>{void run('purchase');}} style={{...button,backgroundColor:fg.brandSurface,opacity:purchaseDisabled?0.65:1}}><Text style={text}>{owned?'Plus active':localPlusCheckout?price?`Test Unlock Plus · ${price}`:priceFailed?'Plus purchase unavailable':'Loading test price…' :playCatalogEnabled?(price?'Play Store price · '+price:priceFailed?'Play Store price unavailable':'Checking Play Store price…'):'Plus purchases unavailable'}</Text></Pressable>
   {priceFailed&&!owned&&<Pressable testID="plus-retry-price" accessibilityRole="button" style={button} onPress={()=>{
    setPriceFailed(false);
    setMessage('');
    setPriceAttempt(attempt=>attempt+1);
   }}><Text style={text}>Retry store price</Text></Pressable>}
   <Pressable testID="plus-restore" accessibilityRole="button" accessibilityState={{disabled:busy,busy}} disabled={busy} onPress={()=>{void run('restore');}} style={button}><Text style={text}>Restore purchases</Text></Pressable>
   <Text testID="plus-ownership" accessibilityLiveRegion="polite" style={text}>{owned?(ownership.status==='cached'||ownership.status==='error'?'Previously verified Plus access · store check pending':'Verified Plus access'):ownership.status==='ready'?'Free plan':ownership.status==='checking'?'Checking store ownership…':'Store ownership unavailable'}</Text>
   {(ownership.status==='cached'||ownership.status==='error')?<Text style={{...text,color:fg.secondaryInk}}>Store verification is temporarily unavailable. Previously verified Android access may continue for up to seven days after the last successful store check. Reconnect to refresh automatically, or use Restore purchases. Existing memories remain accessible.</Text>:null}
   {message?<Text testID="plus-status" accessibilityLiveRegion="polite" style={text}>{message}</Text>:null}
  </View>
  <ScrollView contentContainerStyle={{padding:16,gap:16}}>
   <Text accessibilityRole="header" style={{...text,fontSize:28*scale,fontWeight:'700'}}>CasitaDex plans</Text>
   <Text accessibilityRole="header" style={{...text,fontWeight:'700'}}>Free</Text>
   <Text style={text}>Save up to 20 active and archived memories with up to five photos per memory. Recently Deleted does not count. Recover an existing compatible full backup, including photos, even above 20. Previously recovered active or archived memories may return from Recently Deleted within the retained collection size. New additions above 20 require Plus; limited text imports remain subject to the Free limit. Search, edit, share individual memories and selected photos, or export a readable text report (not a backup).</Text>
   <Text accessibilityRole="header" style={{...text,fontWeight:'700'}}>Plus · US$25.99 once</Text>
   <Text style={text}>Remove the memory-count limit. Keep the same five-photo limit per memory as Free. Create and share full backups, including photos, and restore other memories without the memory-count limit.</Text>
   <Text style={{...text,color:fg.secondaryInk}}>{playCatalogEnabled?(localPlusCheckout?'Google Play test checkout. Select a test payment method.':'Google Play price preview. Checkout is unavailable in this build.'):appleSandbox?'Apple sandbox test purchase.':localPlusCheckout?'Local StoreKit testing only · No real charge. Full backup creation and bounded Free recovery are connected in this test build.':memoryLimitEnforcementEnabled?'QA preview · Real purchases are disabled. The Free memory-count limit and bounded recovery are enabled for testing.':'Preview · Real purchases and the Free memory-count limit are disabled in this build.'}</Text>
   <Pressable accessibilityRole="button" onPress={leave} style={button}><Text style={text}>Not now</Text></Pressable>
  </ScrollView>
 </View>;
}
