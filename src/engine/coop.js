/**
 * Co-op Room & Match Coordinator for AI GIRLS / COMPUTE CRISIS (2-4 Players).
 * Manages waiting room state, join/ready handshake, invite link URLs,
 * Host <-> Client gameplay messages, and graceful disconnect handling.
 */
import { CoopNetwork, generateRoomCode } from './net.js?v=22';
import { getCharacterById } from '../data/characters.js?v=15';

export class CoopManager {
  constructor({ save, game, callbacks = {} }) {
    this.save = save;
    this.game = game;
    this.callbacks = callbacks;

    this.net = new CoopNetwork({
      onMessage: (from, msg) => this.handleMessage(from, msg),
      onStatus: (text) => this.callbacks.onStatus?.(text),
      onPing: (ms, mode) => this.callbacks.onPing?.(ms, mode),
      onDisconnect: () => this.handleDisconnect(),
      onForegroundResume: () => this.handleForegroundResume(),
    });

    this.inRoom = false;
    this.inGame = false;
    this.isHost = false;
    this.reconnecting = false;
    this._reconnectTimer = null;
    this._reconnectAttempts = 0;
    this._lastHostSeen = 0;
    this.roomCode = '';
    this.stageId = save.data.selectedStage || 'void';
    this.difficultyId = save.data.selectedDifficulty || 'normal';
    this.members = []; // [{ peerId, name, charId, outfitId, ready, isHost }]
    this._joinRetryTimer = null;
    this._heartbeatTimer = null;
    this._memberLastSeen = new Map();

    window.addEventListener('beforeunload', () => {
      if (this.inRoom) this.net.leave();
    });
  }

  get myPeerId() {
    return this.net.peerId;
  }

  get nickname() {
    return (this.save.data.nickname || '').trim() || `指挥官_${this.net.peerId.slice(-4).toUpperCase()}`;
  }

  setNickname(name) {
    const clean = String(name || '').trim().slice(0, 12);
    if (clean) {
      this.save.data.nickname = clean;
      this.save.save();
    }
  }

  getMyProfile() {
    const charId = this.save.data.selectedChar || 'gpt';
    const outfitId = this.save.data.selectedOutfits?.[charId] || 'default';
    return {
      peerId: this.myPeerId,
      name: this.nickname,
      charId,
      outfitId,
      ready: this.isHost,
      isHost: this.isHost,
    };
  }

  getInviteUrl() {
    try {
      const u = new URL(window.location.href);
      u.search = '';
      u.hash = '';
      u.searchParams.set('room', this.roomCode);
      return u.toString();
    } catch {
      return `${window.location.origin}${window.location.pathname}?room=${this.roomCode}`;
    }
  }

  async createRoom() {
    this.leave();
    const code = generateRoomCode();
    this.callbacks.onStatus?.('正在连接国内联机中继...');
    await this.net.createRoom(code);
    this.inRoom = true;
    this.inGame = false;
    this.isHost = true;
    this.roomCode = code;
    this.stageId = this.save.data.selectedStage || 'void';
    this.difficultyId = this.save.data.selectedDifficulty || 'normal';
    this.members = [this.getMyProfile()];
    this._startHostHeartbeat();
    this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
    return code;
  }

  async joinRoom(code) {
    this.leave();
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (clean.length < 4) throw new Error('请输入 6 位房间码');
    this.callbacks.onStatus?.(`正在加入房间 ${clean}...`);
    await this.net.joinRoom(clean);
    this.inRoom = true;
    this.inGame = false;
    this.isHost = false;
    this.roomCode = clean;
    this.members = [this.getMyProfile()];
    this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());

    // Send join handshake immediately and retry briefly until Host replies
    const sendJoin = () => {
      if (!this.inRoom || this.net.hostId) return;
      this.net.broadcast({ t: 'join', profile: this.getMyProfile() }, { reliable: true });
    };
    sendJoin();
    let tries = 0;
    this._joinRetryTimer = setInterval(() => {
      tries += 1;
      if (this.net.hostId || !this.inRoom) {
        clearInterval(this._joinRetryTimer);
        this._joinRetryTimer = null;
        return;
      }
      if (tries >= 8) {
        clearInterval(this._joinRetryTimer);
        this._joinRetryTimer = null;
        this.callbacks.onError?.('未找到该房间或房主已离开，请核对房间码');
        this.leave();
        return;
      }
      sendJoin();
    }, 1100);
    return clean;
  }

  _startHostHeartbeat() {
    clearInterval(this._heartbeatTimer);
    this._heartbeatTimer = setInterval(() => {
      if (!this.inRoom || !this.isHost) return;
      if (!this.inGame) {
        this.broadcastRoomState();
      }
      // Tolerate mobile backgrounding (WeChat / app switch): mark reconnecting after 12s, drop only after 60s!
      const now = Date.now();
      let changed = false;
      for (let i = this.members.length - 1; i >= 0; i--) {
        const m = this.members[i];
        if (m.isHost) continue;
        const last = this._memberLastSeen.get(m.peerId) || now;
        const silentMs = now - last;
        if (this.inGame && this.game) {
          this.game.setTeammateReconnecting?.(m.peerId, silentMs > 12000);
        }
        if (silentMs > 60000) {
          this.members.splice(i, 1);
          this._memberLastSeen.delete(m.peerId);
          this.net.removePeer(m.peerId);
          if (this.inGame) this.game.removeCoopTeammate(m.peerId);
          changed = true;
        }
      }
      if (changed) {
        this.broadcastRoomState();
        this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
      }
    }, 3500);
  }

  getRoomSnapshot() {
    return {
      inRoom: this.inRoom,
      inGame: this.inGame,
      isHost: this.isHost,
      roomCode: this.roomCode,
      stageId: this.stageId,
      difficultyId: this.difficultyId,
      members: this.members,
      pingMs: this.net.pingMs,
      transportMode: this.net.transportMode,
      inviteUrl: this.roomCode ? this.getInviteUrl() : '',
    };
  }

  broadcastRoomState() {
    if (!this.isHost || !this.inRoom) return;
    this.net.broadcast({
      t: 'room_state',
      hostId: this.myPeerId,
      stageId: this.stageId,
      difficultyId: this.difficultyId,
      members: this.members,
    }, { reliable: true });
  }

  updateMySelection({ charId, outfitId, ready, name } = {}) {
    if (!this.inRoom) return;
    if (name !== undefined) this.setNickname(name);
    if (charId !== undefined) {
      this.save.data.selectedChar = charId;
      this.save.save();
    }
    if (outfitId !== undefined) {
      const cid = this.save.data.selectedChar || 'gpt';
      if (!this.save.data.selectedOutfits) this.save.data.selectedOutfits = {};
      this.save.data.selectedOutfits[cid] = outfitId;
      this.save.save();
    }

    const me = this.members.find((m) => m.peerId === this.myPeerId);
    const cur = this.getMyProfile();
    if (me) {
      me.name = cur.name;
      me.charId = cur.charId;
      me.outfitId = cur.outfitId;
      if (ready !== undefined) me.ready = !!ready;
    }

    if (this.isHost) {
      this.broadcastRoomState();
      this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
    } else if (this.net.hostId) {
      this.net.sendTo(this.net.hostId, {
        t: 'member_upd',
        name: cur.name,
        charId: cur.charId,
        outfitId: cur.outfitId,
        ready: me ? me.ready : false,
      }, { reliable: true });
    }
  }

  setRoomConfig({ stageId, difficultyId } = {}) {
    if (!this.isHost || !this.inRoom) return;
    if (stageId) {
      this.stageId = stageId;
      this.save.data.selectedStage = stageId;
    }
    if (difficultyId) {
      this.difficultyId = difficultyId;
      this.save.data.selectedDifficulty = difficultyId;
    }
    this.save.save();
    this.broadcastRoomState();
    this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
  }

  startCoopMatch() {
    if (!this.isHost || !this.inRoom) return;
    this.inGame = true;
    const payload = {
      t: 'start_run',
      hostId: this.myPeerId,
      stageId: this.stageId,
      difficultyId: this.difficultyId,
      members: this.members,
    };
    this.net.broadcast(payload, { reliable: true });
    this.callbacks.onMatchStart?.(payload, true);
  }

  handleMessage(from, msg) {
    if (!this.inRoom) return;
    if (this.isHost) {
      this._memberLastSeen.set(from, Date.now());
      if (this.inGame && this.game) this.game.setTeammateReconnecting?.(from, false);
      if (msg.t === 'rejoin') {
        const prof = msg.profile || {};
        let existing = this.members.find((m) => m.peerId === from);
        if (!existing && this.members.length < 4) {
          existing = {
            peerId: from,
            name: String(prof.name || '好友').slice(0, 12),
            charId: getCharacterById(prof.charId || 'deepseek').id,
            outfitId: prof.outfitId || 'default',
            ready: true,
            isHost: false,
          };
          this.members.push(existing);
        }
        if (existing) {
          this.net.removePeer(from);
          this.net.startP2PWith(from);
          if (this.inGame && this.game) {
            this.game.restoreRejoinedTeammate?.(from, existing);
          }
          this.net.sendTo(from, {
            t: 'rejoin_ok',
            hostId: this.myPeerId,
            stageId: this.stageId,
            difficultyId: this.difficultyId,
            members: this.members,
            inGame: this.inGame,
          }, { reliable: true });
          this.broadcastRoomState();
          this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
        }
        return;
      }
      if (msg.t === 'join') {
        if (this.inGame) {
          this.net.sendTo(from, { t: 'reject', reason: '该房间战斗已在进行中，请等待下一局' }, { reliable: true });
          return;
        }
        const existing = this.members.find((m) => m.peerId === from);
        if (!existing) {
          if (this.members.length >= 4) {
            this.net.sendTo(from, { t: 'reject', reason: '房间人数已满（最多 4 人）' }, { reliable: true });
            return;
          }
          const prof = msg.profile || {};
          this.members.push({
            peerId: from,
            name: String(prof.name || '好友').slice(0, 12),
            charId: getCharacterById(prof.charId || 'deepseek').id,
            outfitId: prof.outfitId || 'default',
            ready: false,
            isHost: false,
          });
          // Upgrade to WebRTC P2P automatically in background (falls back smoothly to EMQX WSS)
          this.net.startP2PWith(from);
        }
        this.broadcastRoomState();
        this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
        return;
      }
      if (msg.t === 'member_upd') {
        const m = this.members.find((x) => x.peerId === from);
        if (m) {
          if (msg.name) m.name = String(msg.name).slice(0, 12);
          if (msg.charId) m.charId = getCharacterById(msg.charId).id;
          if (msg.outfitId) m.outfitId = msg.outfitId;
          if (msg.ready !== undefined) m.ready = !!msg.ready;
          this.broadcastRoomState();
          this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
        }
        return;
      }
      if (msg.t === 'bye') {
        const idx = this.members.findIndex((m) => m.peerId === from);
        if (idx !== -1) this.members.splice(idx, 1);
        this._memberLastSeen.delete(from);
        this.net.removePeer(from);
        if (this.inGame) this.game.removeCoopTeammate(from);
        this.broadcastRoomState();
        this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
        return;
      }
      // Forward gameplay inputs / actions / upgrade picks from Guests to Host GameEngine
      if (this.inGame && this.game) {
        this.game.onHostReceiveClientMsg(from, msg);
      }
      return;
    }

    // ---- GUEST SIDE ----
    this._lastHostSeen = Date.now();
    if (msg.t === 'rejoin_ok' || msg.t === 'host_back') {
      this.net.hostId = msg.hostId || from;
      this.stageId = msg.stageId || this.stageId;
      this.difficultyId = msg.difficultyId || this.difficultyId;
      if (Array.isArray(msg.members)) this.members = msg.members;
      this.reconnecting = false;
      this._reconnectAttempts = 0;
      this.callbacks.onStatus?.('✅ 已重新连接房间');
      if (this.inGame && this.game?.player) {
        this.game.vfx?.spawnBanner?.(this.game.player.x, this.game.player.y - 46, '✅ 联机重连成功！', '#4ade80');
      }
      this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
      return;
    }
    if (msg.t === 'reject') {
      this.callbacks.onError?.(msg.reason || '无法加入该房间');
      this.leave();
      return;
    }
    if (msg.t === 'room_state') {
      this.net.hostId = msg.hostId || from;
      this.stageId = msg.stageId || this.stageId;
      this.difficultyId = msg.difficultyId || this.difficultyId;
      this.members = Array.isArray(msg.members) ? msg.members : this.members;
      if (this._joinRetryTimer) {
        clearInterval(this._joinRetryTimer);
        this._joinRetryTimer = null;
      }
      this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
      return;
    }
    if (msg.t === 'bye' && (msg.role === 'host' || from === this.net.hostId)) {
      this.callbacks.onError?.('房主已解散或离开房间');
      const wasInGame = this.inGame;
      this.leave();
      if (wasInGame) this.callbacks.onHostLeftMidGame?.();
      return;
    }
    if (msg.t === 'start_run') {
      this.net.hostId = msg.hostId || from;
      this.stageId = msg.stageId;
      this.difficultyId = msg.difficultyId;
      this.members = msg.members || this.members;
      this.inGame = true;
      this.callbacks.onMatchStart?.(msg, false);
      return;
    }
    if (this.inGame && this.game) {
      this.game.onClientReceiveHostMsg(msg);
    }
  }

  handleForegroundResume() {
    if (!this.inRoom) return;
    // Mobile browser returned from background / WeChat: check socket health & silently reconnect if stale!
    const staleHost = !this.isHost && this.inGame && this._lastHostSeen > 0 && (Date.now() - this._lastHostSeen > 5500);
    if (!this.net.isSocketHealthy() || staleHost) {
      this.attemptReconnect();
    } else if (!this.isHost && this.net.hostId) {
      // Send immediate probe so Host clears any reconnecting stasis tag & refreshes P2P
      this.net.sendTo(this.net.hostId, { t: 'rejoin', profile: this.getMyProfile(), inGame: this.inGame }, { reliable: true });
    } else if (this.isHost) {
      this.net.broadcast({
        t: 'host_back',
        hostId: this.myPeerId,
        stageId: this.stageId,
        difficultyId: this.difficultyId,
        members: this.members,
        inGame: this.inGame,
      }, { reliable: true });
    }
  }

  handleDisconnect() {
    if (!this.inRoom) return;
    this.attemptReconnect();
  }

  attemptReconnect() {
    if (!this.inRoom || this.reconnecting) return;
    this.reconnecting = true;
    this._reconnectAttempts = 0;
    const delays = [800, 1600, 2600, 3800, 5000, 6200];

    const step = async () => {
      if (!this.inRoom) {
        this.reconnecting = false;
        return;
      }
      this._reconnectAttempts += 1;
      const maxTries = delays.length;
      this.callbacks.onStatus?.(`🔄 后台恢复重连中 (${this._reconnectAttempts}/${maxTries})...`);
      try {
        await this.net.reconnect();
        this.reconnecting = false;
        this._reconnectAttempts = 0;
        this._lastHostSeen = Date.now();
        if (this.isHost) {
          this.callbacks.onStatus?.('✅ 房主已自动重连');
          this.net.broadcast({
            t: 'host_back',
            hostId: this.myPeerId,
            stageId: this.stageId,
            difficultyId: this.difficultyId,
            members: this.members,
            inGame: this.inGame,
          }, { reliable: true });
          if (this.inGame && this.game?.player) {
            this.game.vfx?.spawnBanner?.(this.game.player.x, this.game.player.y - 46, '✅ 网络恢复，继续战斗！', '#4ade80');
          }
        } else {
          this.callbacks.onStatus?.('🔄 正在同步房主战局...');
          this.net.broadcast({ t: 'rejoin', profile: this.getMyProfile(), inGame: this.inGame }, { reliable: true });
        }
        this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
        return;
      } catch {
        if (this._reconnectAttempts >= maxTries || !this.inRoom) {
          this.reconnecting = false;
          const wasInGame = this.inGame;
          this.leave();
          this.callbacks.onError?.('网络长时间中断，自动重连失败');
          if (wasInGame) this.callbacks.onHostLeftMidGame?.();
          return;
        }
        this._reconnectTimer = setTimeout(step, delays[this._reconnectAttempts - 1]);
      }
    };

    clearTimeout(this._reconnectTimer);
    this._reconnectTimer = setTimeout(step, 500);
  }

  leave() {
    clearTimeout(this._reconnectTimer);
    this._reconnectTimer = null;
    this.reconnecting = false;
    this._reconnectAttempts = 0;
    clearInterval(this._joinRetryTimer);
    clearInterval(this._heartbeatTimer);
    this._joinRetryTimer = null;
    this._heartbeatTimer = null;
    this._memberLastSeen.clear();
    this.net.leave();
    this.inRoom = false;
    this.inGame = false;
    this.isHost = false;
    this.roomCode = '';
    this.members = [];
    this.callbacks.onRoomUpdate?.(this.getRoomSnapshot());
  }
}
