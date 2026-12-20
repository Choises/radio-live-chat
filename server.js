const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

// 🟢 Για να φαίνεται "Alive" στο UptimeRobot
app.get('/', (req, res) => {
    res.send('Chat Server is Alive!');
});

const server = http.createServer(app);
const io = new Server(server, {
    maxHttpBufferSize: 1e7, // 📸 10MB όριο για μεγάλα GIFs
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const connectedUsers = new Map();
let currentBgUrl = "";
let messageHistory = []; // 📜 Κρατάει τα τελευταία 50 δημόσια μηνύματα
const MAX_HISTORY = 50;

function broadcastUserList() {
    const usersArray = Array.from(connectedUsers.values());
    io.emit('user-list', usersArray);
    io.emit('user-count', usersArray.length);
}

io.on('connection', (socket) => {
    // 1. Στέλνει το ενεργό φόντο (για το rchat.html)
    if (currentBgUrl !== "") {
        socket.emit('update-bg', currentBgUrl);
    }

    // 2. Στέλνει τα τελευταία 50 μηνύματα σε όποιον μόλις μπήκε (και στα 2 chats!)
    if (messageHistory.length > 0) {
        socket.emit('load-history', messageHistory);
    }

    // 🏷️ Υποστηρίζει ΚΑΙ το απλό userId (js.html) ΚΑΙ το αντικείμενο προφίλ (rchat.html)
    socket.on('register-user', (userData) => {
        if (!userData) return;
        if (typeof userData === 'string') {
            socket.join(userData);
            connectedUsers.set(socket.id, { userId: userData, name: 'Επισκέπτης', avatar: '🎧', color: '#00ffcc', isAdmin: false });
        } else if (userData.userId) {
            socket.join(userData.userId);
            connectedUsers.set(socket.id, {
                userId: userData.userId,
                name: userData.name || 'Επισκέπτης',
                avatar: userData.avatar || '🎧',
                color: userData.color || '#00ffcc',
                isAdmin: !!userData.isAdmin
            });
        }
        broadcastUserList();
    });

    socket.on('change-bg', (bgUrl) => {
        currentBgUrl = bgUrl || "";
        io.emit('update-bg', currentBgUrl);
    });

    socket.on('send-message', (data) => {
        // 🗑️ Διαγραφή μηνύματος και από το ιστορικό
        if (data.type === 'delete-message') {
            messageHistory = messageHistory.filter(m => m.messageId !== data.messageId);
            io.emit('receive-message', data);
            return;
        }

        // 🚫 Διαγραφή μηνυμάτων μπαναρισμένου και από το ιστορικό
        if (data.type === 'ban-user') {
            messageHistory = messageHistory.filter(m => m.userId !== data.targetUserId);
            io.emit('receive-message', data);
            return;
        }

        // 🔒 Πριβέ μήνυμα (ΔΕΝ αποθηκεύεται στο δημόσιο ιστορικό)
        if (data.targetUserId && data.type !== 'ban-user') {
            io.to(data.targetUserId).emit('receive-message', data);
            if (data.userId && data.userId !== data.targetUserId) {
                io.to(data.userId).emit('receive-message', data);
            }
            return;
        }

        // 📜 Αποθήκευση δημόσιου μηνύματος στα τελευταία 50
        if (data.message && data.message !== '[REACTION_FAIRY_MAGIC]' && !data.type) {
            messageHistory.push(data);
            if (messageHistory.length > MAX_HISTORY) {
                messageHistory.shift();
            }
        }

        io.emit('receive-message', data);
    });

    socket.on('disconnect', () => {
        connectedUsers.delete(socket.id);
        broadcastUserList();
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
