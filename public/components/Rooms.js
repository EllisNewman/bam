import { ArtLobby } from '../art/theme.js';
import { enterable } from '../art/lobby.mjs';

export default {
    name: 'Rooms',
    components: { ArtLobby },
    template: `
        <art-lobby :rooms="rooms" :loading="loading" :refreshing="refreshing" :pending="pending"
            :username="$root.authStore.getDisplayName()" :status="$root.authStore.connectionStatus"
            :error="error" @back="back" @refresh="refresh" @create="create" @join="join"
            @rename="rename"></art-lobby>`,
    data: () => ({ rooms: [], loading: true, refreshing: false, pending: false, error: '' }),
    async mounted() {
        try {
            const socket = await this.$root.socketManager.getSocket();
            if (this.disposed) return;
            this.listeners = {
                'authenticated': this.refresh,
                'disconnect': () => { this.pending = this.refreshing = this.loading = false; },
                'rooms-list': rooms => {
                    this.rooms = rooms;
                    this.loading = this.refreshing = false;
                },
                'room-created': this.enter,
                'room-joined': this.enter,
                'join-failed': ({reason}) => { this.failed(reason); this.refresh(); },
                'error': ({message}) => this.failed(message)
            };
            for (const [event, fn] of Object.entries(this.listeners)) socket.on(event, fn);
            this.refresh();
            this.timer = setInterval(this.refresh, 10000);
            document.addEventListener('keydown', this.keydown);
        } catch {
            this.loading = false;
            this.failed('无法连接，请稍后重新加载。');
        }
    },
    beforeUnmount() {
        this.disposed = true;
        clearInterval(this.timer);
        document.removeEventListener('keydown', this.keydown);
        for (const [event, fn] of Object.entries(this.listeners ?? {})) {
            this.$root.socketManager.socket?.off(event, fn);
        }
    },
    methods: {
        keydown(e) {
            if (e.key === 'F5') { e.preventDefault(); this.refresh(); }
        },
        refresh() {
            const manager = this.$root.socketManager;
            if (!manager.isAuthenticated || !manager.socket?.connected) return;
            this.refreshing = true;
            manager.socket.emit('get-rooms-list');
        },
        failed(message) {
            this.error = message;
            this.pending = false;
        },
        submit(event, data) {
            if (this.pending) return;
            const manager = this.$root.socketManager;
            if (!manager.isAuthenticated || !manager.socket?.connected) return this.failed('连接中断，请稍后重试');
            this.error = '';
            this.pending = true;
            manager.socket.emit(event, data);
        },
        create({name, maxPlayers}) {
            if (name.trim()) this.submit('create-room', {name:name.trim(), maxPlayers});
        },
        join(id) {
            if (enterable(this.rooms.find(r => r.id === id))) this.submit('join-room', {roomId:id});
        },
        async rename(name) {
            try {
                await this.$root.socketManager.updateUsername(name);
            } catch (e) { this.failed(e.message); }
        },
        enter({roomId}) {
            this.$root.gameRoomId = roomId;
            this.$root.currentView = 'Game';
            history.pushState(null, '', '/game?roomId=' + encodeURIComponent(roomId));
        },
        back() {
            this.$root.currentView = 'Home';
            history.pushState(null, '', '/');
        }
    }
};
