/* MAIN world: intercept only ordinary, connected file pickers during user activation.
 * No extension APIs, clipboard contents, download metadata, or privileged commands here. */
(() => {
  'use strict';
  const proto=HTMLInputElement.prototype;
  const original=Object.getOwnPropertyDescriptor(proto,'showPicker');
  if (!original || typeof original.value !== 'function') return;
  const native=original.value;
  const dispatch=EventTarget.prototype.dispatchEvent;
  const EventCtor=Event;
  function showPicker(...args) {
    if (this instanceof HTMLInputElement && this.type==='file' &&
        this.isConnected && !this.disabled && !this.hasAttribute('webkitdirectory') &&
        !this.hasAttribute('directory') && !this.hasAttribute('capture') &&
        navigator.userActivation?.isActive) {
      const request=new EventCtor('zen-quickfiles:picker-request',{bubbles:true,cancelable:true,composed:true});
      if (!Reflect.apply(dispatch,this,[request])) return;
    }
    return Reflect.apply(native,this,args);
  }
  try {Object.defineProperty(proto,'showPicker',{...original,value:showPicker});} catch {}
})();
