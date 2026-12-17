"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Mic, MicOff, Video, WifiOff } from "lucide-react";

export function LiveBattleMedia(){
  const videoRef=useRef<HTMLVideoElement|null>(null);
  const streamRef=useRef<MediaStream|null>(null);
  const [state,setState]=useState<"IDLE"|"PREVIEW"|"UNAVAILABLE">("IDLE");
  const [error,setError]=useState("");
  const [muted,setMuted]=useState(false);
  const [cameraOn,setCameraOn]=useState(true);

  const stop=()=>{
    streamRef.current?.getTracks().forEach(track=>track.stop());
    streamRef.current=null;
    if(videoRef.current)videoRef.current.srcObject=null;
    setState("IDLE");setCameraOn(true);setMuted(false);
  };
  const preview=async()=>{
    setError("");
    if(!navigator.mediaDevices?.getUserMedia){setState("UNAVAILABLE");setError("This browser does not support camera and microphone access.");return;}
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:true,audio:true});
      streamRef.current=stream;
      if(videoRef.current)videoRef.current.srcObject=stream;
      setState("PREVIEW");
    }catch(reason){
      setState("UNAVAILABLE");
      setError(reason instanceof Error?reason.message:"Camera or microphone permission was not granted.");
    }
  };
  useEffect(()=>()=>{streamRef.current?.getTracks().forEach(track=>track.stop());},[]);
  const toggleCamera=()=>{const next=!cameraOn;streamRef.current?.getVideoTracks().forEach(track=>track.enabled=next);setCameraOn(next);};
  const toggleMic=()=>{const next=!muted;streamRef.current?.getAudioTracks().forEach(track=>track.enabled=!next);setMuted(next);};

  return <section className="battle-media-panel">
    <div className="battle-media-head"><div><span className="battle-media-kicker"><Video size={13}/> LIVE MEDIA</span><h2>Video battle</h2></div><span className="battle-media-status"><i/> PROVIDER NOT CONNECTED</span></div>
    <div className="battle-media-content">
      <div className="battle-media-preview">
        {state==="PREVIEW"?<video ref={videoRef} autoPlay muted playsInline/>:<div className="battle-media-placeholder"><Camera size={25}/><strong>{state==="UNAVAILABLE"?"Camera preview unavailable":"Your camera preview"}</strong><span>Check your device before joining a live video room.</span></div>}
        {state==="PREVIEW"&&<span className="battle-media-local-label">LOCAL DEVICE PREVIEW</span>}
      </div>
      <div className="battle-media-controls">
        <p>Camera and microphone testing works without a provider key. Other participants will not receive your video until the owner connects Setta to its LiveKit project.</p>
        {error&&<small role="status">{error}</small>}
        {state==="PREVIEW"?<div className="battle-media-actions"><button type="button" onClick={toggleCamera}>{cameraOn?<Camera size={14}/>:<CameraOff size={14}/>} {cameraOn?"Camera on":"Camera off"}</button><button type="button" onClick={toggleMic}>{muted?<MicOff size={14}/>:<Mic size={14}/>} {muted?"Mic muted":"Mic on"}</button><button type="button" onClick={stop}>Stop preview</button></div>:<button className="battle-media-start" type="button" onClick={()=>void preview()}><Camera size={14}/> Test camera & microphone</button>}
        <span className="battle-media-note"><WifiOff size={12}/> Local preview only · no remote stream</span>
      </div>
    </div>
  </section>;
}
