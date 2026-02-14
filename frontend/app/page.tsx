"use client";

import { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import Peer from 'simple-peer';

enum UserGender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
}

enum AgeGroup {
  UNDER_18 = 'UNDER_18',
  AGE_18_25 = 'AGE_18_25',
  AGE_26_35 = 'AGE_26_35',
  OVER_35 = 'OVER_35',
}

export default function Home() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [status, setStatus] = useState('Connecting...');
  const [messages, setMessages] = useState<{ sender: string, text: string, type?: 'text' | 'image', data?: string }[]>([]);
  const [input, setInput] = useState('');
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [inQueue, setInQueue] = useState(false);
  const [captchaRequired, setCaptchaRequired] = useState(false);

  // Phase 3: Monetization & Accounts
  const [proToken, setProToken] = useState<string | null>(null);
  const [isPro, setIsPro] = useState(false);
  const [partnerIsPro, setPartnerIsPro] = useState(false);
  const [imagesAllowed, setImagesAllowed] = useState(false);

  // Phase 2: User selection state
  const [isStarted, setIsStarted] = useState(false);
  const [myGender, setMyGender] = useState<UserGender>(UserGender.MALE);
  const [myAge, setMyAge] = useState<AgeGroup>(AgeGroup.AGE_18_25);
  const [targetGender, setTargetGender] = useState<UserGender | 'ANY'>('ANY');
  const [targetAge, setTargetAge] = useState<AgeGroup | 'ANY'>('ANY');

  // Refs for socket listeners to avoid stale closures
  const partnerIdRef = useRef<string | null>(null);
  const imagesAllowedRef = useRef(false);
  const isProRef = useRef(false);
  const socketRef = useRef<Socket | null>(null);

  // WebRTC
  const peerRef = useRef<Peer.Instance | null>(null);

  useEffect(() => {
    // Sync state to refs
    partnerIdRef.current = partnerId;
    imagesAllowedRef.current = imagesAllowed;
    isProRef.current = isPro;
  }, [partnerId, imagesAllowed, isPro]);

  useEffect(() => {
    // Load PRO token from local storage
    const storedToken = localStorage.getItem('pro_token');
    if (storedToken) {
      setProToken(storedToken);
      setIsPro(true);
      isProRef.current = true;
    }

    // Load or generate Device ID for multi-tab prevention
    let deviceId = localStorage.getItem('device_id');
    if (!deviceId) {
      deviceId = Math.random().toString(36).substring(2) + Date.now().toString(36);
      localStorage.setItem('device_id', deviceId);
    }

    const newSocket = io('http://localhost:3001', {
      query: { deviceId }
    });
    setSocket(newSocket);
    socketRef.current = newSocket;

    newSocket.on('connect', () => {
      setStatus('Connected');
    });

    newSocket.on('error', (data: any) => {
      alert(data.message);
      setStatus('Disconnected');
    });

    newSocket.on('captcha_required', () => {
      setCaptchaRequired(true);
      setStatus('CAPTCHA Required');
    });

    newSocket.on('captcha_verified', () => {
      setCaptchaRequired(false);
      setStatus('Verified!');
    });

    newSocket.on('pro_token_granted', (data: any) => {
      localStorage.setItem('pro_token', data.token);
      setProToken(data.token);
      setIsPro(true);
      isProRef.current = true;
      alert('PRO Status Activated!');
    });

    newSocket.on('disconnect', () => {
      setStatus('Disconnected');
      handleChatEnded();
    });

    newSocket.on('match_found', (data: any) => {
      setStatus('Matched!');
      setPartnerId(data.partnerId);
      partnerIdRef.current = data.partnerId;
      setPartnerIsPro(data.isPartnerPro);
      setInQueue(false);
      setMessages([]);
      setImagesAllowed(false);
      imagesAllowedRef.current = false;

      // Auto-allow images if both are PRO
      if (isProRef.current && data.isPartnerPro) {
        setImagesAllowed(true);
        imagesAllowedRef.current = true;
      }
    });

    newSocket.on('partner_disconnected', (data: any) => {
      alert(data.message);
      handleChatEnded();
    });

    newSocket.on('message', (data: any) => {
      setMessages((prev) => [...prev, { sender: 'Partner', text: data.text, type: 'text' }]);
    });

    newSocket.on('images_requested', () => {
      // Don't prompt if already allowed
      if (imagesAllowedRef.current) return;

      if (confirm('Partner wants to enable image sharing. Allow?')) {
        newSocket.emit('allow_images', { partnerId: partnerIdRef.current });
        setImagesAllowed(true);
        imagesAllowedRef.current = true;
        // If we allow, we trigger initPeer as responder
        initPeer(newSocket, false);
      }
    });

    newSocket.on('images_allowed', () => {
      setImagesAllowed(true);
      imagesAllowedRef.current = true;
      initPeer(newSocket, true); // Initiator
    });

    newSocket.on('signal', (data: any) => {
      if (!peerRef.current) initPeer(newSocket, false);
      peerRef.current?.signal(data.signal);
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const handleChatEnded = () => {
    setPartnerId(null);
    partnerIdRef.current = null;
    setInQueue(false);
    setMessages([]);
    setImagesAllowed(false);
    imagesAllowedRef.current = false;
    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }
  };

  const initPeer = (socket: Socket, initiator: boolean) => {
    console.log('Initializing Peer, initiator:', initiator);
    if (peerRef.current) peerRef.current.destroy();

    const p = new Peer({
      initiator,
      trickle: false,
    });

    p.on('signal', (signal) => {
      socket.emit('signal', { partnerId: partnerIdRef.current, signal });
    });

    p.on('connect', () => {
      console.log('P2P Connected!');
    });

    p.on('data', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'image') {
          setMessages((prev) => [...prev, { sender: 'Partner', text: 'Sent an image', type: 'image', data: msg.data }]);
        }
      } catch (e) {
        console.error('Error parsing P2P data', e);
      }
    });

    p.on('error', (err) => {
      console.error('Peer error:', err);
    });

    peerRef.current = p;
  };

  const startChat = () => {
    if (socket) {
      socket.emit('join_queue', {
        gender: myGender,
        ageGroup: myAge,
        targetGender,
        targetAge,
        proToken
      });
      setInQueue(true);
      setIsStarted(true);
      setStatus('Searching...');
    }
  };

  const sendMessage = () => {
    if (socket && partnerId && input.trim()) {
      socket.emit('send_message', { partnerId, text: input });
      setMessages((prev) => [...prev, { sender: 'You', text: input, type: 'text' }]);
      setInput('');
    }
  };

  const disconnectChat = () => {
    if (socket) {
      socket.emit('leave_queue');
      handleChatEnded();
      setIsStarted(false);
      setStatus('Connected');
    }
  };

  const blockUser = () => {
    if (socket && partnerIdRef.current) {
      socket.emit('block_user', { blockedId: partnerIdRef.current });
      disconnectChat();
    }
  };

  const buyPro = () => {
    if (socket) socket.emit('get_pro_token');
  };

  const requestImages = () => {
    if (socket && partnerIdRef.current) {
      if (!imagesAllowedRef.current) {
        socket.emit('request_images', { partnerId: partnerIdRef.current });
        setStatus('Requesting image access...');
      }
    }
  };

  const toggleImages = () => {
    if (isPro) {
      requestImages();
    } else {
      alert('Only PRO users can request image sharing.');
    }
  };

  const sendImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && peerRef.current && peerRef.current.connected) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        try {
          peerRef.current?.send(JSON.stringify({ type: 'image', data: base64 }));
          setMessages((prev) => [...prev, { sender: 'You', text: 'Sent an image', type: 'image', data: base64 }]);
        } catch (e) {
          alert('Failed to send image. Connection might be unstable.');
        }
      };
      reader.readAsDataURL(file);
    } else if (!peerRef.current?.connected) {
      alert('Still connecting P2P... please wait a second.');
    }
  };

  if (captchaRequired) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-6 bg-gray-900 text-white text-center">
        <div className="bg-gray-800 p-8 rounded-xl border border-gray-700 space-y-4">
          <h2 className="text-2xl font-bold">Safety Check</h2>
          <p>Please confirm you are human to continue chatting.</p>
          <button onClick={() => socket?.emit('verify_captcha')} className="bg-blue-600 p-4 rounded-lg w-full font-bold">Verify Me</button>
        </div>
      </main>
    );
  }

  if (!isStarted) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-6 bg-gray-900 text-white relative">
        <div className="bg-gray-800 p-8 rounded-xl shadow-2xl w-full max-w-md space-y-6 border border-gray-700">
          <h1 className="text-3xl font-extrabold text-center bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            Anonymous Chat
          </h1>

          {!isPro && (
            <div className="bg-blue-900/30 border border-blue-500/50 p-4 rounded-lg text-center">
              <p className="text-sm mb-2">Want to send images and skip ads?</p>
              <button onClick={buyPro} className="bg-blue-600 hover:bg-blue-500 text-xs font-bold py-1 px-3 rounded uppercase">Get PRO</button>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Your Gender</label>
              <select value={myGender} onChange={(e) => setMyGender(e.target.value as UserGender)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3 text-white">
                <option value={UserGender.MALE}>Male</option>
                <option value={UserGender.FEMALE}>Female</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Your Age</label>
              <select value={myAge} onChange={(e) => setMyAge(e.target.value as AgeGroup)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3 text-white">
                <option value={AgeGroup.UNDER_18}>Under 18</option>
                <option value={AgeGroup.AGE_18_25}>18–25</option>
                <option value={AgeGroup.AGE_26_35}>26–35</option>
                <option value={AgeGroup.OVER_35}>Over 35</option>
              </select>
            </div>
            <h2 className="text-lg font-semibold text-blue-400 mt-6">I want to meet:</h2>
            <div className="grid grid-cols-2 gap-2">
              <select value={targetGender} onChange={(e) => setTargetGender(e.target.value as any)} className="bg-gray-700 border border-gray-600 rounded-lg p-3 text-white text-sm">
                <option value="ANY">Any Gender</option>
                <option value={UserGender.MALE}>Male</option>
                <option value={UserGender.FEMALE}>Female</option>
              </select>
              <select value={targetAge} onChange={(e) => setTargetAge(e.target.value as any)} className="bg-gray-700 border border-gray-600 rounded-lg p-3 text-white text-sm">
                <option value="ANY">Any Age</option>
                <option value={AgeGroup.UNDER_18}>Under 18</option>
                <option value={AgeGroup.AGE_18_25}>18–25</option>
                <option value={AgeGroup.AGE_26_35}>26–35</option>
                <option value={AgeGroup.OVER_35}>Over 35</option>
              </select>
            </div>
          </div>

          <button onClick={startChat} disabled={status === 'Connecting...'} className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold py-4 px-4 rounded-xl shadow-lg transition-transform active:scale-95">
            Start Chatting
          </button>
        </div>

        {!isPro && (
          <div className="absolute top-10 right-10 w-48 h-96 bg-gray-800 border border-gray-700 hidden lg:flex flex-col items-center justify-center text-gray-500 text-xs">
            <p>Advertisement</p>
            <div className="animate-pulse bg-gray-700 w-32 h-64 mt-4"></div>
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-row bg-gray-900 text-white gap-4 p-4 font-sans">
      {/* Side Ads for Free users */}
      {!isPro && (
        <div className="hidden xl:flex w-40 flex-col gap-4 text-center">
          <div className="bg-gray-800 h-64 border border-gray-700 p-2 flex items-center justify-center text-xs text-gray-500">AD BANNERS</div>
          <div className="bg-gray-800 flex-1 border border-gray-700 p-2 flex items-center justify-center text-xs text-gray-500">GO PRO TO HIDE</div>
        </div>
      )}

      <div className="flex-1 max-w-5xl mx-auto flex flex-col h-[calc(100vh-2rem)] bg-gray-800 rounded-2xl shadow-2xl overflow-hidden border border-gray-700">
        <header className="p-4 bg-gray-700/50 flex justify-between items-center border-b border-gray-600 shadow-sm">
          <div className="flex flex-col">
            <h2 className="font-bold flex items-center gap-2">
              <span className={`w-3 h-3 rounded-full ${status === 'Matched!' ? 'bg-green-500 animate-pulse' : 'bg-yellow-500'}`}></span>
              {status}
            </h2>
            {partnerId && (
              <span className="text-[10px] uppercase tracking-widest text-gray-400">
                Partner: {partnerIsPro ? '✨ PRO USER' : 'Free User'}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            {partnerId && !imagesAllowed && isPro && (
              <button onClick={toggleImages} className="bg-purple-600/20 hover:bg-purple-600/40 text-purple-400 font-bold py-1 px-3 rounded-lg border border-purple-500/50 text-xs transition-colors">
                📷 Enable Photos
              </button>
            )}
            {partnerId && (
              <button onClick={blockUser} className="bg-orange-500/20 hover:bg-orange-500/40 text-orange-500 font-bold py-1 px-3 rounded-lg border border-orange-500/50 text-xs transition-colors">
                Block
              </button>
            )}
            <button onClick={disconnectChat} className="bg-red-500/20 hover:bg-red-500/40 text-red-500 font-bold py-1 px-3 rounded-lg border border-red-500/50 text-sm transition-colors">
              Finish
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && !partnerId && status === 'Searching...' && (
            <div className="flex flex-col items-center justify-center h-full space-y-6 opacity-30">
              <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              <div className="text-center">
                <p className="text-2xl font-light">Finding your match...</p>
                <p className="text-xs uppercase tracking-widest mt-2">{targetGender} • {targetAge}</p>
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.sender === 'You' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${msg.sender === 'You' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-gray-700 text-gray-100 rounded-bl-none shadow-md'}`}>
                {msg.type === 'image' ? (
                  <img src={msg.data} alt="Sent image" className="rounded-lg max-w-full cursor-pointer hover:opacity-90 transition-opacity" onClick={() => window.open(msg.data || '', '_blank')} />
                ) : (
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                )}
                <span className="text-[9px] opacity-40 block mt-1">{msg.sender}</span>
              </div>
            </div>
          ))}
        </div>

        {partnerId && (
          <div className="p-4 bg-gray-900/40 border-t border-gray-600 backdrop-blur-md">
            <div className="flex gap-2 items-center">
              {imagesAllowed && (
                <label className="flex items-center justify-center w-12 h-12 bg-gray-700 hover:bg-gray-600 rounded-xl cursor-pointer transition-colors border border-gray-500/30">
                  <span className="text-xl">📷</span>
                  <input type="file" accept="image/*" className="hidden" onChange={sendImage} />
                </label>
              )}
              <input
                type="text"
                placeholder="Say something nice..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 bg-gray-900/80 border border-gray-600 rounded-xl p-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-sans"
                onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
              />
              <button onClick={sendMessage} className="bg-blue-600 hover:bg-blue-500 text-white font-bold p-3 rounded-xl shadow-lg transition-transform active:scale-95">
                <span className="md:hidden">➤</span>
                <span className="hidden md:inline">Send Message</span>
              </button>
            </div>
            {!imagesAllowed && isPro && <p className="text-[10px] text-gray-500 mt-2 text-center uppercase tracking-tighter">Images disabled. Click "Enable Photos" to start sharing.</p>}
          </div>
        )}
      </div>
    </main>
  );
}
