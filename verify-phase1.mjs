import { io } from 'socket.io-client';

const URL = 'http://localhost:3001';
const clientA = io(URL, { autoConnect: false });
const clientB = io(URL, { autoConnect: false });

let step = 0;

function pass(msg) {
    console.log(`[PASS] ${msg}`);
    step++;
}

function fail(msg) {
    console.error(`[FAIL] ${msg}`);
    process.exit(1);
}

async function verify() {
    console.log('Starting Phase 1 Verification...');

    // 1. Connect Client A
    clientA.connect();
    await new Promise(resolve => clientA.on('connect', resolve));
    pass('Client A Connected');

    // 2. Client A Joins Queue
    clientA.emit('join_queue', { gender: 'ANY', ageGroup: 'ANY' });
    await new Promise(resolve => clientA.on('queue_status', (data) => {
        if (data.message.includes('Waiting')) resolve();
    }));
    pass('Client A Joined Queue');

    // 3. Connect Client B
    clientB.connect();
    await new Promise(resolve => clientB.on('connect', resolve));
    pass('Client B Connected');

    // 4. Client B Joins Queue -> Should Match
    clientB.emit('join_queue', { gender: 'ANY', ageGroup: 'ANY' });

    const matchPromiseA = new Promise(resolve => clientA.on('match_found', resolve));
    const matchPromiseB = new Promise(resolve => clientB.on('match_found', resolve));

    const [matchA, matchB] = await Promise.all([matchPromiseA, matchPromiseB]);

    if (matchA.partnerId === clientB.id && matchB.partnerId === clientA.id) {
        pass('Match Found successfully');
    } else {
        fail('Match data incorrect');
    }

    // 5. Chat
    clientA.emit('send_message', { partnerId: matchA.partnerId, text: 'Hello B' });

    await new Promise(resolve => clientB.on('message', (data) => {
        if (data.text === 'Hello B' && data.senderId === clientA.id) {
            pass('Message received correctly');
            resolve();
        }
    }));

    console.log('ALL TESTS PASSED');
    clientA.disconnect();
    clientB.disconnect(); // Corrected type: disconnect() is synchronous/fire-and-forget
    process.exit(0);
}

verify().catch(err => {
    console.error(err);
    process.exit(1);
});
