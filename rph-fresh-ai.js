// Jana semula dengan AI — mod "fresh" yang melangkau kandungan siap
// (blueprint / source plan / activity & induction library) supaya RPH dibina
// semula daripada bukti sumber dan kemudian disunting oleh Fusion AI.
// Dimuatkan SEJURUS selepas app-v03334-original.js (sebelum hotfix blueprint
// membalut buildSourceAwarePedagogy / effectiveRphLessonMap).
(function(root){
  'use strict';
  if(root.__RPH_FRESH_AI__) return;

  const STORE_KEY='rph-fresh-ai-v1';
  const api={
    enabled:true,
    origBuildPedagogy:root.buildSourceAwarePedagogy,
    origEffectiveMap:root.effectiveRphLessonMap
  };

  function readStored(){
    try{
      const v=root.localStorage?.getItem(STORE_KEY);
      if(v==='0')api.enabled=false;
      if(v==='1')api.enabled=true;
    }catch{}
  }
  function persist(){
    try{root.localStorage?.setItem(STORE_KEY,api.enabled?'1':'0');}catch{}
  }

  // Bina pedagogi daripada fungsi ASAL (sebelum blueprint membalut) dengan
  // pustaka aktiviti/induksi dikosongkan sementara — tiada kandungan library.
  api.buildPedagogy=function(map,activities,btRef,uiEn,classId){
    if(typeof api.origBuildPedagogy!=='function')return null;
    const prevAct=state.rphActivityLibrary, prevInd=state.rphInductionLibrary;
    state.rphActivityLibrary=[]; state.rphInductionLibrary=[];
    try{
      return api.origBuildPedagogy(map,activities,btRef,uiEn,classId);
    } finally {
      state.rphActivityLibrary=prevAct; state.rphInductionLibrary=prevInd;
    }
  };
  api.effectiveMap=function(map,ev,built){
    return typeof api.origEffectiveMap==='function'?api.origEffectiveMap(map,ev,built):map;
  };

  root.__RPH_FRESH_AI__=api;
  root.rphFreshAiBuildPedagogy=api.buildPedagogy;
  root.rphFreshAiEffectiveMap=api.effectiveMap;

  function wire(){
    const box=document.getElementById('rphFreshAi');
    if(!box)return;
    box.checked=api.enabled;
    box.addEventListener('change',()=>{api.enabled=box.checked;persist();});
  }
  readStored();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire,{once:true});else wire();
})(typeof window!=='undefined'?window:globalThis);
