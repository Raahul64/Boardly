const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const createApp = require('../app');
const User = require('../models/User');
const Room = require('../models/Room');

let mongod;
let server;
let baseUrl;
let emittedEvents = [];

async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function registerUser(name, email) {
  const res = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: { name, email, password: 'password123' },
  });
  assert.equal(res.status, 201);
  return { token: res.data.token, user: res.data.user };
}

describe('Board Favourites API', () => {
  before(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret-for-favourites';
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const app = createApp();
    // Attach a mock io tracker to verify favouriting never emits socket events
    app.set('io', {
      to: () => ({
        emit: (event, payload) => emittedEvents.push({ event, payload }),
      }),
      emit: (event, payload) => emittedEvents.push({ event, payload }),
    });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });

  beforeEach(async () => {
    emittedEvents = [];
    await Promise.all([User.deleteMany({}), Room.deleteMany({})]);
  });

  it('allows owner and joined member to favourite and un-favourite idempotently without socket events', async () => {
    const owner = await registerUser('Alice Owner', 'alice@example.com');
    const member = await registerUser('Bob Member', 'bob@example.com');

    const created = await apiRequest('/api/rooms', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Sprint Board' },
    });
    assert.equal(created.status, 201);
    const boardId = created.data.room._id;
    const roomCode = created.data.room.roomCode;

    const joined = await apiRequest('/api/rooms/join', {
      method: 'POST',
      token: member.token,
      body: { roomCode },
    });
    assert.equal(joined.status, 200);

    // Owner favourites the board twice (idempotent, no duplicates)
    const fav1 = await apiRequest(`/api/boards/${boardId}/favourite`, {
      method: 'PUT',
      token: owner.token,
    });
    assert.equal(fav1.status, 200);
    assert.equal(fav1.data.isFavourite, true);

    const fav2 = await apiRequest(`/api/boards/${boardId}/favourite`, {
      method: 'PUT',
      token: owner.token,
    });
    assert.equal(fav2.status, 200);
    assert.equal(fav2.data.isFavourite, true);

    const ownerDoc = await User.findById(owner.user._id);
    assert.equal(ownerDoc.favouriteBoards.length, 1);

    // Member's view of the same board is still not favourited
    const memberRoomsBefore = await apiRequest('/api/rooms', { token: member.token });
    assert.equal(memberRoomsBefore.status, 200);
    assert.equal(memberRoomsBefore.data.rooms[0].isFavourite, false);

    // Member can favourite the same board independently
    const memberFav = await apiRequest(`/api/boards/${boardId}/favourite`, {
      method: 'PUT',
      token: member.token,
    });
    assert.equal(memberFav.status, 200);
    assert.equal(memberFav.data.isFavourite, true);

    const memberRoomsAfter = await apiRequest('/api/rooms', { token: member.token });
    assert.equal(memberRoomsAfter.data.rooms[0].isFavourite, true);

    // Owner un-favourites twice (idempotent) without affecting member
    const unfav1 = await apiRequest(`/api/boards/${boardId}/favourite`, {
      method: 'DELETE',
      token: owner.token,
    });
    assert.equal(unfav1.status, 200);
    assert.equal(unfav1.data.isFavourite, false);

    const unfav2 = await apiRequest(`/api/boards/${boardId}/favourite`, {
      method: 'DELETE',
      token: owner.token,
    });
    assert.equal(unfav2.status, 200);
    assert.equal(unfav2.data.isFavourite, false);

    const ownerRoomsAfter = await apiRequest('/api/rooms', { token: owner.token });
    assert.equal(ownerRoomsAfter.data.rooms[0].isFavourite, false);

    const memberRoomsStillFav = await apiRequest('/api/rooms', { token: member.token });
    assert.equal(memberRoomsStillFav.data.rooms[0].isFavourite, true);

    // Favouriting must not emit any Socket.IO events
    assert.equal(emittedEvents.length, 0);
  });

  it('rejects unauthenticated, non-member, invalid id, and missing board requests', async () => {
    const owner = await registerUser('Alice Owner', 'alice@example.com');
    const outsider = await registerUser('Eve Outsider', 'eve@example.com');

    const created = await apiRequest('/api/rooms', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Private Board' },
    });
    const boardId = created.data.room._id;

    // 401 unauthenticated
    const unauthPut = await apiRequest(`/api/boards/${boardId}/favourite`, { method: 'PUT' });
    assert.equal(unauthPut.status, 401);
    const unauthDel = await apiRequest(`/api/boards/${boardId}/favourite`, { method: 'DELETE' });
    assert.equal(unauthDel.status, 401);

    // 403 non-member
    const forbiddenPut = await apiRequest(`/api/boards/${boardId}/favourite`, {
      method: 'PUT',
      token: outsider.token,
    });
    assert.equal(forbiddenPut.status, 403);
    const forbiddenDel = await apiRequest(`/api/boards/${boardId}/favourite`, {
      method: 'DELETE',
      token: outsider.token,
    });
    assert.equal(forbiddenDel.status, 403);

    // 400 invalid ObjectId
    const invalidPut = await apiRequest('/api/boards/not-a-valid-id/favourite', {
      method: 'PUT',
      token: owner.token,
    });
    assert.equal(invalidPut.status, 400);

    // 404 nonexistent valid ObjectId
    const fakeId = new mongoose.Types.ObjectId().toString();
    const missingPut = await apiRequest(`/api/boards/${fakeId}/favourite`, {
      method: 'PUT',
      token: owner.token,
    });
    assert.equal(missingPut.status, 404);
  });

  it('filters GET /api/rooms?favourites=true per user and cleans up removed/deleted boards', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const bob = await registerUser('Bob', 'bob@example.com');

    const b1 = await apiRequest('/api/rooms', {
      method: 'POST',
      token: alice.token,
      body: { name: 'Board One' },
    });
    const b2 = await apiRequest('/api/rooms', {
      method: 'POST',
      token: alice.token,
      body: { name: 'Board Two' },
    });
    const b1Id = b1.data.room._id;
    const b2Id = b2.data.room._id;

    // Bob joins Board One and favourites it; Alice favourites Board Two
    await apiRequest('/api/rooms/join', {
      method: 'POST',
      token: bob.token,
      body: { roomCode: b1.data.room.roomCode },
    });
    await apiRequest(`/api/boards/${b1Id}/favourite`, { method: 'PUT', token: bob.token });
    await apiRequest(`/api/boards/${b2Id}/favourite`, { method: 'PUT', token: alice.token });

    const aliceFavs = await apiRequest('/api/rooms?favourites=true', { token: alice.token });
    assert.equal(aliceFavs.status, 200);
    assert.equal(aliceFavs.data.rooms.length, 1);
    assert.equal(aliceFavs.data.rooms[0]._id, b2Id);
    assert.equal(aliceFavs.data.rooms[0].isFavourite, true);

    const bobFavs = await apiRequest('/api/rooms?favourites=true', { token: bob.token });
    assert.equal(bobFavs.status, 200);
    assert.equal(bobFavs.data.rooms.length, 1);
    assert.equal(bobFavs.data.rooms[0]._id, b1Id);

    // Simulate removing Bob from Board One and deleting Board Two
    await Room.updateOne({ _id: b1Id }, { $pull: { members: { user: bob.user._id } } });
    await Room.findByIdAndDelete(b2Id);

    const bobFavsAfterRemoval = await apiRequest('/api/rooms?favourites=true', { token: bob.token });
    assert.equal(bobFavsAfterRemoval.status, 200);
    assert.equal(bobFavsAfterRemoval.data.rooms.length, 0);

    const aliceFavsAfterDelete = await apiRequest('/api/rooms?favourites=true', { token: alice.token });
    assert.equal(aliceFavsAfterDelete.status, 200);
    assert.equal(aliceFavsAfterDelete.data.rooms.length, 0);

    // Verify stale favouriteBoards entries were pruned on User documents
    const [aliceDoc, bobDoc] = await Promise.all([
      User.findById(alice.user._id),
      User.findById(bob.user._id),
    ]);
    assert.equal(aliceDoc.favouriteBoards.length, 0);
    assert.equal(bobDoc.favouriteBoards.length, 0);
  });
});
