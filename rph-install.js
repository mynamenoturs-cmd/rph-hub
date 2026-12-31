(()=>{
  const buttons=[...document.querySelectorAll('[data-install-hub]')];
  const guide=document.getElementById('installGuide');
  const choices=[...guide.querySelectorAll('details')];
  const native=document.getElementById('installNative');
  const display=matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)');
  const apple=/iPad|iPhone|iPod/i.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const platform=apple?'ios':/android/i.test(navigator.userAgent)?'android':'desktop';
  let invitation=null,installed=false,busy=false;
  function render(){
    const hide=installed||display.matches||navigator.standalone===true;
    for(const button of buttons){
      button.hidden=hide;
      button.disabled=busy;
    }
    native.hidden=!invitation;
    if(hide&&guide.open)guide.close();
  }
  function help(){
    for(const item of choices)item.open=item.dataset.platform===platform;
    if(!guide.open)guide.showModal();
  }
  async function install(){
    if(busy||installed)return;
    if(!invitation)return help();
    const event=invitation;
    invitation=null;
    busy=true;
    if(guide.open)guide.close();
    render();
    try{
      const result=await event.prompt();
      const choice=await event.userChoice||result;
      if(choice?.outcome==='accepted')installed=true;
    }catch{if(!installed)help()}
    finally{busy=false;render()}
  }
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();
    invitation=event;
    render();
  });
  window.addEventListener('appinstalled',()=>{
    installed=true;
    invitation=null;
    render();
  });
  display.addEventListener?.('change',render);
  window.addEventListener('pageshow',render);
  for(const button of [...buttons,native])button.addEventListener('click',install);
  render();
})();
