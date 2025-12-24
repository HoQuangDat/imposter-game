import * as React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  List,
  ListItem,
  ListItemText,
  Avatar,
  Chip,
  Card,
  CardContent,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Alert,
  LinearProgress
} from '@mui/material';
import { 
  Send, 
  People, 
  HowToVote, 
  Visibility,
  VisibilityOff,
  EmojiPeople,
  Place
} from '@mui/icons-material';
import io from 'socket.io-client';

// Get socket URL - use network IP if accessing via network, otherwise localhost
const getSocketURL = () => {
  const hostname = window.location.hostname;
  // If accessing via IP address, use that IP for socket too
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
    return `http://${hostname}:3001`;
  }
  return import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';
};
const socket = io(getSocketURL());

function Game() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = React.useState([]);
  const [message, setMessage] = React.useState('');
  const [room, setRoom] = React.useState(null);
  const [playerName, setPlayerName] = React.useState('');
  const [role, setRole] = React.useState(null); // 'spy' or 'citizen'
  const [location, setLocation] = React.useState(null);
  const [showRole, setShowRole] = React.useState(false);
  const [voteDialogOpen, setVoteDialogOpen] = React.useState(false);
  const [selectedVote, setSelectedVote] = React.useState(null);
  const [votes, setVotes] = React.useState({});
  const [gameResult, setGameResult] = React.useState(null);
  const [hasVoted, setHasVoted] = React.useState(false);
  const [gamePhase, setGamePhase] = React.useState('waiting'); // waiting, discussion, voting, result
  const [discussionTimeLeft, setDiscussionTimeLeft] = React.useState(0);
  const [isEliminated, setIsEliminated] = React.useState(false);
  const [eliminatedPlayers, setEliminatedPlayers] = React.useState([]);
  const messagesEndRef = React.useRef(null);

  React.useEffect(() => {
    // Get player name from localStorage
    const storedName = localStorage.getItem(`playerName_${roomId}`);
    if (storedName) {
      setPlayerName(storedName);
      // Rejoin room immediately to get role and sync state
      console.log(`Rejoining room ${roomId} as ${storedName}`);
      socket.emit('joinRoom', { roomId, playerName: storedName });
    } else {
      // If no stored name, try to get from previous navigation
      console.warn('No player name found in localStorage');
    }

    socket.on('roleAssigned', ({ role: playerRole, keyword: gameKeyword, roundNumber }) => {
      console.log('🎭 Role assigned:', playerRole, 'Keyword:', gameKeyword, 'Round:', roundNumber);
      console.log('Setting role to:', playerRole);
      console.log('Setting keyword (location) to:', gameKeyword);
      
      setRole(playerRole);
      setLocation(gameKeyword); // Use keyword instead of location
      setShowRole(true);
      
      // Don't auto-hide in offline mode - let user control
      setTimeout(() => setShowRole(false), 15000); // Hide after 15 seconds
    });

    socket.on('newMessage', ({ playerName: name, message: msg, timestamp }) => {
      setMessages((prev) => [
        ...prev,
        { playerName: name, message: msg, timestamp }
      ]);
    });

    socket.on('playerJoined', ({ room: updatedRoom }) => {
      setRoom(updatedRoom);
    });

    socket.on('playerLeft', ({ room: updatedRoom }) => {
      setRoom(updatedRoom);
    });

    socket.on('gameStarted', ({ room: updatedRoom }) => {
      setRoom(updatedRoom);
    });

    socket.on('voteUpdate', ({ votes: updatedVotes, totalPlayers, votedPlayers }) => {
      console.log('📊 Vote update:', votedPlayers, '/', totalPlayers);
      setVotes(updatedVotes);
    });

    socket.on('roundResult', (result) => {
      console.log('📊 Round result:', result);
      setGameResult(result);
      setGamePhase('result');
      
      // Check if current player is eliminated
      if (result.eliminatedPlayers) {
        const myPlayer = room?.players.find(p => p.name === playerName);
        if (myPlayer && result.eliminatedPlayers.includes(myPlayer.id)) {
          setIsEliminated(true);
        }
        setEliminatedPlayers(result.eliminatedPlayers);
      }
    });

    socket.on('nextRoundStarted', ({ discussionEndsAt, roundNumber }) => {
      console.log('🔄 Next round started:', roundNumber);
      setGameResult(null);
      setGamePhase('discussion');
      const timeLeft = Math.floor((discussionEndsAt - Date.now()) / 1000);
      setDiscussionTimeLeft(timeLeft);
      setHasVoted(false);
    });

    socket.on('gameEnded', (result) => {
      console.log('🏆 Game ended:', result);
      setGameResult(result);
      setGamePhase('finished');
    });

    socket.on('discussionStarted', ({ room: updatedRoom, discussionEndsAt }) => {
      console.log('💬 Discussion started, ends at:', discussionEndsAt);
      setGamePhase('discussion');
      setRoom(updatedRoom);
      const timeLeft = Math.floor((discussionEndsAt - Date.now()) / 1000);
      setDiscussionTimeLeft(timeLeft);
    });

    socket.on('votingStarted', ({ room: updatedRoom }) => {
      console.log('🗳️ Voting started');
      setGamePhase('voting');
      setRoom(updatedRoom);
      setHasVoted(false);
    });

    socket.on('gameStateUpdate', ({ room: updatedRoom }) => {
      setRoom(updatedRoom);
      if (updatedRoom.eliminatedPlayers) {
        setEliminatedPlayers(updatedRoom.eliminatedPlayers);
      }
    });

    // Request current game state
    socket.emit('requestGameState', { roomId });

    return () => {
      socket.off('roleAssigned');
      socket.off('newMessage');
      socket.off('playerJoined');
      socket.off('playerLeft');
      socket.off('gameStarted');
      socket.off('discussionStarted');
      socket.off('votingStarted');
      socket.off('voteUpdate');
      socket.off('roundResult');
      socket.off('nextRoundStarted');
      socket.off('gameEnded');
      socket.off('gameStateUpdate');
    };
  }, [roomId]);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Discussion timer countdown
  React.useEffect(() => {
    if (gamePhase === 'discussion' && discussionTimeLeft > 0) {
      const timer = setInterval(() => {
        setDiscussionTimeLeft(prev => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [gamePhase, discussionTimeLeft]);

  const handleSendMessage = () => {
    if (!message.trim() || !playerName) {
      console.warn('Cannot send message: missing message or playerName');
      return;
    }

    if (isEliminated) {
      alert('Bạn đã bị loại, không thể chat nữa!');
      return;
    }

    console.log('💬 Sending message:', message, 'from', playerName);
    socket.emit('sendMessage', {
      roomId,
      message: message.trim(),
      playerName
    });

    setMessage('');
  };

  const handleVote = () => {
    if (!selectedVote) return;

    if (isEliminated) {
      alert('Bạn đã bị loại, không thể vote!');
      return;
    }

    console.log('🗳️ Voting for:', selectedVote);
    socket.emit('vote', {
      roomId,
      targetPlayerId: selectedVote
    });

    setHasVoted(true);
    setVoteDialogOpen(false);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleNewGame = () => {
    navigate('/');
  };

  if (!playerName) {
    return (
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h5" gutterBottom>
            Đang tải...
          </Typography>
        </Paper>
      </Container>
    );
  }

  // Game Result Dialog
  if (gameResult) {
    const spyPlayer = room?.players.find(p => p.id === gameResult.spyId);
    const votedOutPlayer = gameResult.votedOutPlayer;
    const didWin = gameResult.winner === (role === 'spy' ? 'spy' : 'citizens');

    return (
      <Container maxWidth="md" sx={{ py: 2 }} className="px-2 sm:px-4">
        <Paper sx={{ p: { xs: 2, sm: 4 }, textAlign: 'center' }}>
          <Typography variant="h3" component="h1" gutterBottom className="text-2xl sm:text-4xl">
            {didWin ? '🎉 Chiến thắng!' : '😢 Thất bại!'}
          </Typography>
          
          <Divider sx={{ my: 3 }} />

          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={6}>
              <Card sx={{ bgcolor: gameResult.winner === 'citizens' ? '#4caf50' : '#f44336', color: 'white' }}>
                <CardContent>
                  <Typography variant="h6">Người chơi bị vote</Typography>
                  <Typography variant="h4" sx={{ mt: 1 }}>
                    {votedOutPlayer?.name || 'Không rõ'}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 1 }}>
                    {gameResult.isSpy ? '🕵️ Là gián điệp!' : '👤 Không phải gián điệp'}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} sm={6}>
              <Card sx={{ bgcolor: '#667eea', color: 'white' }}>
                <CardContent>
                  <Typography variant="h6">Gián điệp thực sự</Typography>
                  <Typography variant="h4" sx={{ mt: 1 }}>
                    {spyPlayer?.name || 'Không rõ'}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 1 }}>
                    🕵️ Đã giấu mặt suốt game
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Place sx={{ fontSize: 40, color: '#667eea', mb: 1 }} />
                  <Typography variant="h6">Địa điểm</Typography>
                  <Typography variant="h4" sx={{ mt: 1, color: '#667eea' }}>
                    {gameResult.location}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          <Divider sx={{ my: 3 }} />

          <Typography variant="h6" gutterBottom>
            Kết quả bình chọn
          </Typography>
          <List>
            {Object.entries(gameResult.voteCounts || {}).map(([playerId, count]) => {
              const player = room?.players.find(p => p.id === playerId);
              return (
                <ListItem key={playerId}>
                  <ListItemText
                    primary={player?.name || 'Không rõ'}
                    secondary={`${count} phiếu`}
                  />
                  <Chip 
                    label={`${count} 🗳️`} 
                    color={playerId === gameResult.spyId ? 'error' : 'default'}
                  />
                </ListItem>
              );
            })}
          </List>

          <Box sx={{ mt: 3, display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              size="large"
              onClick={handleNewGame}
              className="w-full sm:w-auto"
            >
              Chơi game mới
            </Button>
          </Box>
        </Paper>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 2 }} className="px-2 sm:px-4">
      {/* Header */}
      <Paper sx={{ p: { xs: 2, sm: 3 }, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <People />
            <Typography variant="h6" className="text-sm sm:text-lg">
              🕵️ Game Gián Điệp
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            {room && (
              <Chip
                label={`${room.players.length} người`}
                size="small"
                icon={<People />}
              />
            )}
            <Button
              variant="outlined"
              size="small"
              startIcon={showRole ? <VisibilityOff /> : <Visibility />}
              onClick={() => setShowRole(!showRole)}
              className="text-xs sm:text-sm"
            >
              {showRole ? 'Ẩn' : 'Xem'} vai trò
            </Button>
          </Box>
        </Box>
      </Paper>

      {/* Role Display */}
      {showRole && (
        <Alert 
          severity={role === 'spy' ? 'error' : 'success'}
          sx={{ mb: 2 }}
          icon={role === 'spy' ? '🕵️' : '👤'}
        >
          {role ? (
            <>
              <Typography variant="h6" className="text-sm sm:text-base">
                {role === 'spy' ? '🕵️ Bạn là GIÁN ĐIỆP!' : '👤 Bạn là DÂN LÀNG'}
              </Typography>
              <Typography variant="body1" sx={{ mt: 1, mb: 1 }}>
                📝 Từ khóa của bạn: <strong style={{ fontSize: '1.3rem', color: role === 'spy' ? '#d32f2f' : '#2e7d32' }}>{location || 'Đang tải...'}</strong>
              </Typography>
              {role === 'spy' && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  💡 Nhiệm vụ: Giả vờ biết từ khóa và tìm hiểu từ khóa dân làng là gì!
                </Typography>
              )}
              {role === 'citizen' && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  💡 Nhiệm vụ: Mô tả từ khóa mà không để lộ, tìm ra gián điệp!
                </Typography>
              )}
            </>
          ) : (
            <Typography variant="body1">
              Đang chờ nhận vai trò...
            </Typography>
          )}
        </Alert>
      )}

      {/* Eliminated Player Notice */}
      {isEliminated && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          <Typography variant="h6">
            ☠️ Bạn đã bị loại!
          </Typography>
          <Typography variant="body2" sx={{ mt: 1 }}>
            Bạn chỉ có thể quan sát phần còn lại của trò chơi.
          </Typography>
        </Alert>
      )}

      {/* Discussion Timer */}
      {gamePhase === 'discussion' && discussionTimeLeft > 0 && (
        <Paper sx={{ p: 2, mb: 2, bgcolor: '#4caf50', color: 'white' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="h6" className="text-base sm:text-lg">
              ⏰ Thời gian thảo luận
            </Typography>
            <Typography variant="h4" className="text-2xl sm:text-4xl">
              {formatTime(discussionTimeLeft)}
            </Typography>
          </Box>
          <LinearProgress
            variant="determinate"
            value={(discussionTimeLeft / 120) * 100}
            sx={{ 
              mt: 1, 
              height: 8, 
              borderRadius: 1,
              bgcolor: 'rgba(255,255,255,0.3)',
              '& .MuiLinearProgress-bar': { bgcolor: 'white' }
            }}
          />
        </Paper>
      )}

      {/* Chat Area */}
      <Paper sx={{ height: { xs: '50vh', sm: '55vh' }, display: 'flex', flexDirection: 'column', mb: 2 }}>
        <Box sx={{ flex: 1, overflow: 'auto', p: { xs: 1, sm: 2 } }}>
          <List>
            {messages.map((msg, index) => (
              <ListItem key={index} alignItems="flex-start" sx={{ px: { xs: 0, sm: 2 } }}>
                <Avatar sx={{ mr: { xs: 1, sm: 2 }, bgcolor: '#667eea', width: { xs: 32, sm: 40 }, height: { xs: 32, sm: 40 } }}>
                  {msg.playerName.charAt(0).toUpperCase()}
                </Avatar>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography variant="subtitle2" component="span" className="text-xs sm:text-sm">
                        {msg.playerName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" className="text-xs">
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </Typography>
                    </Box>
                  }
                  secondary={
                    <Typography variant="body1" sx={{ mt: 0.5 }} className="text-sm sm:text-base">
                      {msg.message}
                    </Typography>
                  }
                />
              </ListItem>
            ))}
            {messages.length === 0 && (
              <ListItem>
                <ListItemText
                  primary="💬 Bắt đầu thảo luận để tìm ra gián điệp!"
                  primaryTypographyProps={{ align: 'center', color: 'text.secondary' }}
                />
              </ListItem>
            )}
          </List>
          <div ref={messagesEndRef} />
        </Box>

        <Divider />

        {/* Message Input */}
        <Box sx={{ p: { xs: 1, sm: 2 }, borderTop: 1, borderColor: 'divider' }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <TextField
              fullWidth
              placeholder={isEliminated ? "Bạn đã bị loại, không thể chat..." : "Nhập tin nhắn..."}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              variant="outlined"
              size="small"
              className="text-sm sm:text-base"
              disabled={isEliminated}
            />
            <Button
              variant="contained"
              startIcon={<Send />}
              onClick={handleSendMessage}
              disabled={!message.trim() || isEliminated}
              className="whitespace-nowrap"
              size="small"
            >
              <span className="hidden sm:inline">Gửi</span>
              <span className="sm:hidden">📤</span>
            </Button>
          </Box>
        </Box>
      </Paper>

      {/* Vote Button */}
      <Paper sx={{ p: 2 }}>
        {gamePhase === 'discussion' && (
          <Alert severity="info" sx={{ mb: 2 }}>
            ⏰ Đợi hết thời gian thảo luận để bình chọn
          </Alert>
        )}
        
        <Button
          fullWidth
          variant="contained"
          size="large"
          startIcon={<HowToVote />}
          onClick={() => setVoteDialogOpen(true)}
          disabled={hasVoted || isEliminated || gamePhase !== 'voting'}
          color={hasVoted ? 'success' : 'primary'}
          className="text-sm sm:text-base"
        >
          {isEliminated ? '☠️ Đã bị loại' : hasVoted ? '✅ Đã bình chọn' : '🗳️ Bình chọn gián điệp'}
        </Button>
        {gamePhase === 'voting' && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, textAlign: 'center' }} className="text-xs sm:text-sm">
            Đã vote: {Object.keys(votes).length}/{(room?.players.length || 0) - eliminatedPlayers.length} người
          </Typography>
        )}
      </Paper>

      {/* Vote Dialog */}
      <Dialog 
        open={voteDialogOpen} 
        onClose={() => setVoteDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        fullScreen={window.innerWidth < 600}
      >
        <DialogTitle className="text-base sm:text-xl">
          <HowToVote sx={{ mr: 1 }} />
          Bình chọn ai là gián điệp?
        </DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            Không thể vote chính bạn hoặc người đã bị loại
          </Alert>
          <List>
            {room?.players
              .filter(player => 
                player.name !== playerName && // Cannot vote self
                !eliminatedPlayers.includes(player.id) // Cannot vote eliminated
              )
              .map((player) => (
                <ListItem
                  key={player.id}
                  button
                  selected={selectedVote === player.id}
                  onClick={() => setSelectedVote(player.id)}
                  sx={{
                    border: selectedVote === player.id ? 2 : 1,
                    borderColor: selectedVote === player.id ? 'primary.main' : 'divider',
                    borderRadius: 1,
                    mb: 1
                  }}
                >
                  <Avatar sx={{ mr: 2, bgcolor: '#667eea' }}>
                    {player.name.charAt(0).toUpperCase()}
                  </Avatar>
                  <ListItemText 
                    primary={player.name}
                    primaryTypographyProps={{ className: 'text-sm sm:text-base' }}
                  />
                  {selectedVote === player.id && (
                    <Chip label="Đã chọn" color="primary" size="small" />
                  )}
                </ListItem>
              ))}
          </List>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setVoteDialogOpen(false)}>
            Hủy
          </Button>
          <Button
            onClick={handleVote}
            variant="contained"
            disabled={!selectedVote}
            startIcon={<HowToVote />}
          >
            Xác nhận vote
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default Game;
