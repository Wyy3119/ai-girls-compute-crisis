/**
 * Zero-cost, China-direct Dual-Mode Multiplayer Transport for AI GIRLS / COMPUTE CRISIS.
 * - Signalling & Guaranteed Relay: Minimal pure-JS MQTT 3.1.1 over WSS (wss://broker.emqx.io:8084/mqtt)
 *   — ZERO external CDN libraries, verified reachable directly from mainland China without VPN.
 * - Fast-Path P2P Upgrade: Native WebRTC RTCDataChannel using China-friendly STUN servers
 *   (Tencent QQ / MiWiFi / Bilibili) with automatic transparent fallback to EMQX WSS relay!
 */

const DEFAULT_BROKER_WSS = 'wss://broker.emqx.io:8084/mqtt';
const TOPIC_PREFIX = 'aigirls_cc_v17/r';

const ICE_SERVERS = [
  { urls: 'stun:stun.qq.com:3478' },
  { urls: 'stun:stun.miwifi.com:3478' },
  { urls: 'stun:stun.chat.bilibili.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

const enc = new TextEncoder();
const dec = new TextDecoder();

function encodeVarLen(len) {
  const out = [];
  let x = len;
  do {
    let b = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) b |= 128;
    out.push(b);
  } while (x > 0);
  return out;
}

function encodeUtf8Str(str) {
  const bytes = enc.encode(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function concatBytes(...arrays) {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) {
    out.set(a, off);
    off += a.length;
  }
  return out;
}

/**
 * Tiny pure-JS MQTT 3.1.1 over WebSocket client (QoS 0, clean session).
 */
class MiniMqttWs {
  constructor(url = DEFAULT_BROKER_WSS) {
    this.url = url;
    this.ws = null;
    this.connected = false;
    this.packetId = 1;
    this.pingTimer = null;
    this.buf = new Uint8Array(0);
    this.onMessage = null;
    this.onClose = null;
  }

  connect(clientId, timeoutMs = 9000) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (ok, err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (ok) resolve();
        else reject(err || new Error('连接联机中继服务器超时'));
      };
      const timer = setTimeout(() => {
        try { this.ws?.close(); } catch {}
        done(false, new Error('连接中继超时，请检查网络后重试'));
      }, timeoutMs);

      try {
        this.ws = new WebSocket(this.url, 'mqtt');
        this.ws.binaryType = 'arraybuffer';
      } catch (err) {
        done(false, err);
        return;
      }

      this.ws.onopen = () => {
        const proto = encodeUtf8Str('MQTT');
        const header = new Uint8Array([0x04, 0x02, 0x00, 0x1e]); // v3.1.1, clean session, 30s keepalive
        const cid = encodeUtf8Str(clientId);
        const body = concatBytes(proto, header, cid);
        const pkt = concatBytes(new Uint8Array([0x10, ...encodeVarLen(body.length)]), body);
        this.ws.send(pkt);
      };

      this.ws.onmessage = (ev) => {
        const chunk = new Uint8Array(ev.data);
        this.buf = concatBytes(this.buf, chunk);
        this._drainBuffer(done);
      };

      this.ws.onerror = () => {
        done(false, new Error('无法连接到公共联机中继通道'));
      };

      this.ws.onclose = () => {
        this.connected = false;
        clearInterval(this.pingTimer);
        if (!settled) done(false, new Error('联机中继连接已断开'));
        else if (this.onClose) this.onClose();
      };
    });
  }

  _drainBuffer(onConnAck) {
    while (this.buf.length >= 2) {
      const headerByte = this.buf[0];
      const type = headerByte >> 4;
      let mult = 1;
      let remLen = 0;
      let idx = 1;
      let ok = false;
      while (idx < this.buf.length && idx <= 4) {
        const b = this.buf[idx++];
        remLen += (b & 127) * mult;
        mult *= 128;
        if ((b & 128) === 0) { ok = true; break; }
      }
      if (!ok || this.buf.length < idx + remLen) break;

      const payload = this.buf.subarray(idx, idx + remLen);
      this.buf = this.buf.subarray(idx + remLen);

      if (type === 2) {
        // CONNACK
        if (payload.length >= 2 && payload[1] === 0) {
          this.connected = true;
          clearInterval(this.pingTimer);
          this.pingTimer = setInterval(() => {
            if (this.ws && this.ws.readyState === 1) {
              this.ws.send(new Uint8Array([0xc0, 0x00]));
            }
          }, 18000);
          if (onConnAck) onConnAck(true);
        } else if (onConnAck) {
          onConnAck(false, new Error('中继服务拒绝连接'));
        }
      } else if (type === 3) {
        // PUBLISH (QoS 0/1)
        if (payload.length >= 2) {
          const tLen = (payload[0] << 8) | payload[1];
          const topic = dec.decode(payload.subarray(2, 2 + tLen));
          const qos = (headerByte & 0x06) >> 1;
          const bodyStart = 2 + tLen + (qos > 0 ? 2 : 0);
          const msgBytes = payload.subarray(bodyStart);
          if (this.onMessage) this.onMessage(topic, dec.decode(msgBytes));
        }
      }
    }
  }

  subscribe(topic) {
    if (!this.ws || this.ws.readyState !== 1) return;
    const pid = this.packetId++;
    if (this.packetId > 65000) this.packetId = 1;
    const body = concatBytes(new Uint8Array([(pid >> 8) & 0xff, pid & 0xff]), encodeUtf8Str(topic), new Uint8Array([0x00]));
    const pkt = concatBytes(new Uint8Array([0x82, ...encodeVarLen(body.length)]), body);
    this.ws.send(pkt);
  }

  publish(topic, text) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    const tBytes = encodeUtf8Str(topic);
    const pBytes = enc.encode(text);
    const body = concatBytes(tBytes, pBytes);
    const pkt = concatBytes(new Uint8Array([0x30, ...encodeVarLen(body.length)]), body);
    this.ws.send(pkt);
    return true;
  }

  close() {
    clearInterval(this.pingTimer);
    this.connected = false;
    if (this.ws) {
      try {
        if (this.ws.readyState === 1) this.ws.send(new Uint8Array([0xe0, 0x00]));
        this.ws.close();
      } catch {}
      this.ws = null;
    }
  }
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

/**
 * High-level 2-4 Player Room Manager (EMQX WSS Signalling/Fallback + Automatic WebRTC P2P Fast-Path).
 */
export class CoopNetwork {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.mqtt = null;
    this.peerId = `p_${Math.random().toString(36).slice(2, 9)}`;
    this.roomCode = '';
    this.role = null; // 'host' | 'client'
    this.hostId = null;
    this.connected = false;
    this.rtcPeers = new Map(); // remoteId -> { pc, dc, open }
    this.pingMs = 0;
    this._pingTimer = null;
    this._lastPong = 0;
    this._intentionalLeave = false;
    this.brokerUrl = DEFAULT_BROKER_WSS;

    // Mobile background / network recovery listeners (iOS Safari / WeChat / Android Chrome app switching!)
    this._onVisibility = () => {
      if (document.visibilityState === 'visible' && this.roomCode && !this._intentionalLeave) {
        this.callbacks.onForegroundResume?.();
      }
    };
    this._onOnline = () => {
      if (this.roomCode && !this._intentionalLeave) {
        this.callbacks.onForegroundResume?.();
      }
    };
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('online', this._onOnline);
    window.addEventListener('pageshow', this._onOnline);
  }

  isSocketHealthy() {
    return !!(this.connected && this.mqtt && this.mqtt.connected && this.mqtt.ws && this.mqtt.ws.readyState === 1);
  }

  get transportMode() {
    if (!this.connected) return 'offline';
    for (const p of this.rtcPeers.values()) {
      if (p.open) return 'p2p';
    }
    return 'relay';
  }

  async createRoom(roomCode = generateRoomCode(), brokerUrl = DEFAULT_BROKER_WSS) {
    this.leave();
    this._intentionalLeave = false;
    this.roomCode = roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    this.role = 'host';
    this.hostId = this.peerId;
    this.brokerUrl = brokerUrl || DEFAULT_BROKER_WSS;
    await this._connectMqtt();
    return this.roomCode;
  }

  async joinRoom(roomCode, brokerUrl = DEFAULT_BROKER_WSS) {
    this.leave();
    this._intentionalLeave = false;
    this.roomCode = roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (this.roomCode.length < 4) throw new Error('请输入有效的房间码');
    this.role = 'client';
    this.hostId = null;
    this.brokerUrl = brokerUrl || DEFAULT_BROKER_WSS;
    await this._connectMqtt();
    return this.roomCode;
  }

  // Reconnect MQTT WSS & clear broken WebRTC channels while preserving roomCode, role, peerId, and hostId!
  async reconnect() {
    if (!this.roomCode || this._intentionalLeave) throw new Error('无有效联机房间');
    clearInterval(this._pingTimer);
    this._pingTimer = null;
    for (const id of [...this.rtcPeers.keys()]) this.removePeer(id);
    if (this.mqtt) {
      this.mqtt.onClose = null;
      this.mqtt.close();
      this.mqtt = null;
    }
    this.connected = false;
    await this._connectMqtt();
    return this.roomCode;
  }

  async _connectMqtt() {
    const mqtt = new MiniMqttWs(this.brokerUrl);
    this.mqtt = mqtt;
    mqtt.onMessage = (topic, raw) => this._handleMqttMessage(topic, raw);
    mqtt.onClose = () => {
      if (this._intentionalLeave) return;
      if (this.connected) {
        this.connected = false;
        this.callbacks.onStatus?.('🔄 连接中断，准备自动重连...');
        this.callbacks.onDisconnect?.();
      }
    };
    const cid = `aigirls_${this.peerId}_${Date.now().toString(36).slice(-4)}`;
    await mqtt.connect(cid);
    this.connected = true;
    this._lastPong = performance.now();
    mqtt.subscribe(`${TOPIC_PREFIX}/${this.roomCode}/#`);

    clearInterval(this._pingTimer);
    this._pingTimer = setInterval(() => {
      if (!this.connected) return;
      if (this.mqtt && this.mqtt.ws && this.mqtt.ws.readyState !== 1) {
        this.connected = false;
        this.callbacks.onDisconnect?.();
        return;
      }
      if (this.role === 'client' && this.hostId) {
        this.sendTo(this.hostId, { t: 'ping', ts: performance.now() });
      }
    }, 3000);
    this.callbacks.onStatus?.('已连接国内中继');
  }

  _topic(sub) {
    return `${TOPIC_PREFIX}/${this.roomCode}/${sub}`;
  }

  _handleMqttMessage(topic, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || msg._from === this.peerId) return;
    if (msg._to && msg._to !== this.peerId) return;

    const from = msg._from;
    if (msg.t === 'rtc_offer' || msg.t === 'rtc_answer' || msg.t === 'rtc_ice') {
      this._handleRtcSignal(from, msg);
      return;
    }
    this._dispatchPayload(from, msg);
  }

  _dispatchPayload(from, msg) {
    if (msg.t === 'ping') {
      this.sendTo(from, { t: 'pong', ts: msg.ts });
      return;
    }
    if (msg.t === 'pong') {
      this.pingMs = Math.max(1, Math.round((performance.now() - msg.ts) * 0.5));
      this._lastPong = performance.now();
      this.callbacks.onPing?.(this.pingMs, this.transportMode);
      return;
    }
    this.callbacks.onMessage?.(from, msg);
  }

  // Initiate optional WebRTC P2P DataChannel upgrade (falls back automatically to WSS if blocked)
  async startP2PWith(remoteId) {
    if (typeof RTCPeerConnection === 'undefined' || this.rtcPeers.has(remoteId)) return;
    try {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const entry = { pc, dc: null, open: false };
      this.rtcPeers.set(remoteId, entry);

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          this._publishDirect(remoteId, { t: 'rtc_ice', c: ev.candidate });
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
          entry.open = false;
          this.callbacks.onPing?.(this.pingMs, this.transportMode);
        }
      };

      const dc = pc.createDataChannel('game', { ordered: false, maxRetransmits: 0 });
      this._attachDataChannel(remoteId, entry, dc);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this._publishDirect(remoteId, { t: 'rtc_offer', sdp: offer });
    } catch {
      // Silently stay on guaranteed EMQX WSS relay!
    }
  }

  async _handleRtcSignal(remoteId, msg) {
    if (typeof RTCPeerConnection === 'undefined') return;
    try {
      if (msg.t === 'rtc_offer') {
        let entry = this.rtcPeers.get(remoteId);
        if (entry) { try { entry.pc.close(); } catch {} }
        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        entry = { pc, dc: null, open: false };
        this.rtcPeers.set(remoteId, entry);

        pc.onicecandidate = (ev) => {
          if (ev.candidate) this._publishDirect(remoteId, { t: 'rtc_ice', c: ev.candidate });
        };
        pc.ondatachannel = (ev) => {
          this._attachDataChannel(remoteId, entry, ev.channel);
        };
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
            entry.open = false;
            this.callbacks.onPing?.(this.pingMs, this.transportMode);
          }
        };

        await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this._publishDirect(remoteId, { t: 'rtc_answer', sdp: answer });
      } else if (msg.t === 'rtc_answer') {
        const entry = this.rtcPeers.get(remoteId);
        if (entry && entry.pc.signalingState === 'have-local-offer') {
          await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        }
      } else if (msg.t === 'rtc_ice') {
        const entry = this.rtcPeers.get(remoteId);
        if (entry && entry.pc.remoteDescription) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(msg.c));
        }
      }
    } catch {
      // Ignore P2P errors; EMQX WSS relay remains active!
    }
  }

  _attachDataChannel(remoteId, entry, dc) {
    entry.dc = dc;
    dc.onopen = () => {
      entry.open = true;
      this.callbacks.onStatus?.('🟢 P2P 极速直连已建立');
      this.callbacks.onPing?.(this.pingMs, this.transportMode);
    };
    dc.onclose = () => {
      entry.open = false;
      this.callbacks.onPing?.(this.pingMs, this.transportMode);
    };
    dc.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg) this._dispatchPayload(remoteId, msg);
    };
  }

  _publishDirect(targetId, payload) {
    if (!this.mqtt || !this.connected) return false;
    const envelope = { ...payload, _from: this.peerId, _to: targetId };
    return this.mqtt.publish(this._topic(`to/${targetId}`), JSON.stringify(envelope));
  }

  sendTo(targetId, payload, { reliable = false } = {}) {
    if (!this.connected) return false;
    const entry = this.rtcPeers.get(targetId);
    if (!reliable && entry && entry.open && entry.dc && entry.dc.readyState === 'open') {
      try {
        entry.dc.send(JSON.stringify(payload));
        return true;
      } catch {}
    }
    return this._publishDirect(targetId, payload);
  }

  broadcast(payload, { reliable = false } = {}) {
    if (!this.connected) return false;
    const text = JSON.stringify({ ...payload, _from: this.peerId });
    if (!reliable && this.rtcPeers.size > 0) {
      let allP2P = true;
      for (const entry of this.rtcPeers.values()) {
        if (entry.open && entry.dc && entry.dc.readyState === 'open') {
          try { entry.dc.send(text); } catch { allP2P = false; }
        } else {
          allP2P = false;
        }
      }
      if (allP2P) return true;
    }
    return this.mqtt ? this.mqtt.publish(this._topic('all'), text) : false;
  }

  removePeer(remoteId) {
    const entry = this.rtcPeers.get(remoteId);
    if (entry) {
      try { entry.dc?.close(); } catch {}
      try { entry.pc?.close(); } catch {}
      this.rtcPeers.delete(remoteId);
    }
  }

  leave() {
    this._intentionalLeave = true;
    clearInterval(this._pingTimer);
    this._pingTimer = null;
    if (this.connected && this.mqtt) {
      try {
        this.broadcast({ t: 'bye', role: this.role }, { reliable: true });
      } catch {}
    }
    for (const id of [...this.rtcPeers.keys()]) this.removePeer(id);
    if (this.mqtt) {
      this.mqtt.onClose = null;
      this.mqtt.close();
      this.mqtt = null;
    }
    this.connected = false;
    this.role = null;
    this.hostId = null;
    this.roomCode = '';
    this.pingMs = 0;
  }
}
