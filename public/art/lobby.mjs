export function enterable(room) {
    return !!room && (room.canRejoin || (room.status === 'waiting' && room.players < room.maxPlayers));
}

export function browseRooms(rooms, filter, search) {
    const term = search.trim().toLowerCase();
    const priority = r => r.canRejoin ? 0 : enterable(r) ? 1 : 2;
    return rooms.filter(r => (filter === 'all' || (filter === 'open' ? enterable(r) : r.status === filter))
        && (r.name.toLowerCase().includes(term) || r.id.toLowerCase().includes(term)))
        .sort((a,b) => priority(a) - priority(b) || b.createdAt - a.createdAt);
}
