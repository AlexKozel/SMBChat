import { io } from 'socket.io-client';

const URL = 'http://localhost:3001';
const clientA = io(URL, { autoConnect: false, query: { deviceId: 'test-A' } });
const clientB = io(URL, { autoConnect: false, query: { deviceId: 'test-B' } });

console.log('Starting Phase 2 Verification...');

async function runTest() {
    clientA.connect();
    clientB.connect();
    await Promise.all([
        new Promise(r => clientA.on('connect', r)),
        new Promise(r => clientB.on('connect', r))
    ]);

    console.log('[PASS] Clients connected');

    // Client A joins first
    clientA.emit('join_queue', { gender: 'MALE', ageGroup: 'AGE_18_25', targetGender: 'FEMALE', targetAge: 'ANY' });

    // Wait for A to be in queue
    await new Promise(r => clientA.on('queue_status', (data) => {
        if (data.message.includes('Waiting')) r();
    }));
    console.log('[PASS] Client A in queue');

    // Client B joins
    clientB.emit('join_queue', { gender: 'FEMALE', ageGroup: 'AGE_18_25', targetGender: 'MALE', targetAge: 'ANY' });

    const matchA = await new Promise(r => clientA.on('match_found', r));
    console.log('[PASS] Preference Match Found');

    // 2. Test Block
    clientA.emit('block_user', { blockedId: matchA.partnerId });
    console.log('[PASS] Client A blocked Client B');

    // Try to match again - should FAIL to match A and B
    clientA.emit('join_queue', { gender: 'MALE', ageGroup: 'AGE_18_25', targetGender: 'FEMALE', targetAge: 'ANY' });
    await new Promise(r => setTimeout(r, 500)); // Give it a moment
    clientB.emit('join_queue', { gender: 'FEMALE', ageGroup: 'AGE_18_25', targetGender: 'MALE', targetAge: 'ANY' });

    // Wait a bit to ensure no match happens
    const timeout = new Promise((_, reject) => setTimeout(() => reject('SAFE_TIMEOUT'), 2000));
    try {
        await Promise.race([
            new Promise(r => clientA.on('match_found', () => r('MATCHED'))),
            timeout
        ]);
        console.error('[FAIL] Users matched again despite block!');
        process.exit(1);
    } catch (e) {
        if (e === 'SAFE_TIMEOUT') {
            console.log('[PASS] Users did NOT match after block (Correct behavior)');
        } else {
            throw e;
        }
    }

    console.log('ALL PHASE 2 TESTS PASSED');
    process.exit(0);
}

runTest().catch(err => {
    console.error(err);
    process.exit(1);
});
