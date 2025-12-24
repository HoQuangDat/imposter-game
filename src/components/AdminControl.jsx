import * as React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Button,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  Chip,
  Grid,
  Card,
  CardContent,
  ToggleButton,
  ToggleButtonGroup,
  LinearProgress,
  Alert,
  Divider,
  TextField
} from '@mui/material';
import {
  PlayArrow,
  Visibility,
  Timer,
  HowToVote,
  EmojiEvents
} from '@mui/icons-material';
import io from 'socket.io-client';

const getSocketURL = () => {
  const hostname = window.location.hostname;
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
    return `http://${hostname}:3001`;
  }
  return import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';
};

const socket = io(getSocketURL());

function AdminControl() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  
  const [room, setRoom] = React.useState(null);
  const [selectedSpies, setSelectedSpies] = React.useState([]);
  const [autoSelect, setAutoSelect] = React.useState(true);
  const [citizenKeyword, setCitizenKeyword] = React.useState('');
  const [spyKeyword, setSpyKeyword] = React.useState('');
  const [showKeywordSuggestions, setShowKeywordSuggestions] = React.useState(false);
  const [gamePhase, setGamePhase] = React.useState('setup'); // setup, waiting, discussion, voting, result
  const [timeLeft, setTimeLeft] = React.useState(0);
  const [votes, setVotes] = React.useState({});
  const [adminToken, setAdminToken] = React.useState('');

  // Keyword suggestions
  const keywordSuggestions = [
    { citizen: 'Sữa Tươi', spy: 'Sữa Chua' },
    { citizen: 'Bàn Chải Đánh Răng', spy: 'Bàn Chải Quần Áo' },
    { citizen: 'Mì Tôm', spy: 'Phở Ăn Liền' },
    { citizen: 'Cây Tre', spy: 'Cây Trúc' },
    { citizen: 'Trái Đất', spy: 'Mặt Trăng' },
    { citizen: 'Thịt Bò', spy: 'Thịt Trâu' },
    { citizen: 'Cà Phê', spy: 'Trà Sữa' },
    { citizen: 'Xe Máy', spy: 'Xe Đạp' },
    { citizen: 'Bơi', spy: 'Lặn' },
    { citizen: 'Tủ Lạnh', spy: 'Tủ Đông' },
    { citizen: 'Chuột', spy: 'Hamster' },
    { citizen: 'Kính Mắt', spy: 'Kính Râm' },
    { citizen: 'Máy Bay', spy: 'Trực Thăng' },
    { citizen: 'Sông', spy: 'Hồ' },
    { citizen: 'Bánh Mì', spy: 'Bánh Bao' },
    { citizen: 'Áo Khoác', spy: 'Áo Gió' },
    { citizen: 'Gà', spy: 'Vịt' },
    { citizen: 'Giáo Viên', spy: 'Giảng Viên' },
    { citizen: 'Phim Chiếu Rạp', spy: 'Phim Truyền Hình' },
    { citizen: 'Táo', spy: 'Lê' },
  ];

  React.useEffect(() => {
    console.log('🔌 AdminControl mounted, socket connected:', socket.connected);
    console.log('Room ID:', roomId);

    // Get admin token from localStorage
    const token = localStorage.getItem(`adminToken_${roomId}`);
    console.log('Admin token from localStorage:', token);
    setAdminToken(token || '');

    // Ensure socket is connected
    if (!socket.connected) {
      console.log('🔄 Socket not connected, connecting...');
      socket.connect();
    }

    // Request game state
    socket.emit('requestGameState', { roomId });

    socket.on('connect', () => {
      console.log('✅ Socket connected');
      socket.emit('requestGameState', { roomId });
    });

    socket.on('disconnect', () => {
      console.warn('⚠️ Socket disconnected');
    });

    socket.on('error', (error) => {
      console.error('❌ Socket error:', error);
      alert('Lỗi: ' + error);
    });

    socket.on('enterSetup', ({ room: updatedRoom }) => {
      console.log('📋 Entered setup phase');
      setRoom(updatedRoom);
      setGamePhase('setup');
    });

    socket.on('gameStateUpdate', ({ room: updatedRoom }) => {
      setRoom(updatedRoom);
      if (updatedRoom.gameData) {
        setGamePhase(updatedRoom.gameData.phase);
      }
    });

    socket.on('playerJoined', ({ room: updatedRoom }) => {
      setRoom(updatedRoom);
    });

    socket.on('rolesAssigned', ({ room: updatedRoom }) => {
      console.log('✅ Roles assigned, waiting for admin action');
      setRoom(updatedRoom);
      setGamePhase('waiting'); // Waiting for admin to start discussion
    });

    socket.on('discussionStarted', ({ room: updatedRoom, discussionEndsAt }) => {
      console.log('💬 Discussion started');
      setRoom(updatedRoom);
      setGamePhase('discussion');
      setTimeLeft(Math.floor((discussionEndsAt - Date.now()) / 1000));
    });

    socket.on('votingStarted', ({ room: updatedRoom }) => {
      console.log('🗳️ Voting started');
      setRoom(updatedRoom);
      setGamePhase('voting');
      setVotes({});
    });

    socket.on('voteUpdate', ({ votes: updatedVotes, votedPlayers, totalPlayers }) => {
      setVotes(updatedVotes);
      console.log(`📊 Votes: ${votedPlayers}/${totalPlayers}`);
    });

    socket.on('roundResult', (result) => {
      console.log('📊 Round result:', result);
      setGamePhase('result');
    });

    socket.on('nextRoundStarted', ({ room: updatedRoom, discussionEndsAt, roundNumber }) => {
      console.log(`🔄 Round ${roundNumber} started`);
      setRoom(updatedRoom);
      setGamePhase('discussion');
      setTimeLeft(Math.floor((discussionEndsAt - Date.now()) / 1000));
      setVotes({});
    });

    socket.on('gameEnded', (result) => {
      console.log('🏆 Game ended:', result);
      setGamePhase('finished');
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('error');
      socket.off('enterSetup');
      socket.off('gameStateUpdate');
      socket.off('playerJoined');
      socket.off('rolesAssigned');
      socket.off('discussionStarted');
      socket.off('votingStarted');
      socket.off('voteUpdate');
      socket.off('roundResult');
      socket.off('nextRoundStarted');
      socket.off('gameEnded');
    };
  }, [roomId]);

  // Timer countdown
  React.useEffect(() => {
    if (gamePhase === 'discussion' && timeLeft > 0) {
      const timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
        // Time's up, start voting  
        socket.emit('startVoting', { roomId, adminToken });
        return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [gamePhase, timeLeft, roomId]);

  const handleSelectPlayer = (playerId) => {
    if (autoSelect) return;
    
    setSelectedSpies(prev => {
      if (prev.includes(playerId)) {
        return prev.filter(id => id !== playerId);
      } else {
        return [...prev, playerId];
      }
    });
  };

  const handleStartGame = () => {
    console.log('🎮 handleStartGame called');
    console.log('Keywords:', citizenKeyword, spyKeyword);
    console.log('Socket connected:', socket.connected);
    console.log('Room ID:', roomId);
    
    if (!citizenKeyword.trim() || !spyKeyword.trim()) {
      alert('Vui lòng nhập từ khóa cho cả Dân làng và Gián điệp!');
      return;
    }

    if (citizenKeyword.trim() === spyKeyword.trim()) {
      alert('Từ khóa phải khác nhau!');
      return;
    }

    console.log('Emitting assignSpies with token:', adminToken);
    socket.emit('assignSpies', {
      roomId,
      spyIds: autoSelect ? null : selectedSpies,
      auto: autoSelect,
      citizenKeyword: citizenKeyword.trim(),
      spyKeyword: spyKeyword.trim(),
      adminToken: adminToken
    });
  };

  const handleStartDiscussion = () => {
    console.log('Starting discussion with token:', adminToken);
    socket.emit('startDiscussion', { roomId, adminToken });
  };
  
  const handleStartVotingManual = () => {
    console.log('Starting voting with token:', adminToken);
    socket.emit('startVoting', { roomId, adminToken });
  };


  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!room) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h5">Đang tải...</Typography>
        </Paper>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 2 }} className="px-2 sm:px-4">
      {/* Header */}
      <Paper sx={{ p: 2, mb: 2, bgcolor: '#667eea', color: 'white' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Typography variant="h5" className="text-lg sm:text-xl">
            👨‍⚖️ Admin Control Panel
          </Typography>
          <Chip
            label={`Round ${room.currentRound || 0}`}
            sx={{ bgcolor: 'white', color: '#667eea', fontWeight: 'bold' }}
          />
        </Box>
      </Paper>

      {/* Setup Phase */}
      {gamePhase === 'setup' && (
        <Grid container spacing={2}>
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                🎯 Chọn Gián Điệp
              </Typography>

              <Box sx={{ mb: 3 }}>
                <ToggleButtonGroup
                  value={autoSelect ? 'auto' : 'manual'}
                  exclusive
                  onChange={(e, val) => val && setAutoSelect(val === 'auto')}
                  fullWidth
                >
                  <ToggleButton value="auto">
                    Tự động (Ngẫu nhiên)
                  </ToggleButton>
                  <ToggleButton value="manual">
                    Chọn thủ công
                  </ToggleButton>
                </ToggleButtonGroup>
              </Box>

              {!autoSelect && (
                <Alert severity="info" sx={{ mb: 2 }}>
                  Chọn {room.players.length <= 5 ? '1-2' : '2'} người làm gián điệp
                </Alert>
              )}

              {/* Keyword Input */}
              <Paper elevation={0} sx={{ p: 2, mb: 3, bgcolor: 'rgba(102, 126, 234, 0.1)', border: '2px solid #667eea' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6" color="primary">
                    📝 Nhập từ khóa
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setShowKeywordSuggestions(!showKeywordSuggestions)}
                  >
                    {showKeywordSuggestions ? 'Ẩn' : 'Gợi ý'} 💡
                  </Button>
                </Box>

                <TextField
                  fullWidth
                  label="Từ khóa Dân làng 👤"
                  variant="outlined"
                  value={citizenKeyword}
                  onChange={(e) => setCitizenKeyword(e.target.value)}
                  sx={{ mb: 2 }}
                  placeholder="Vd: Sữa Tươi"
                />
                <TextField
                  fullWidth
                  label="Từ khóa Gián điệp 🕵️"
                  variant="outlined"
                  value={spyKeyword}
                  onChange={(e) => setSpyKeyword(e.target.value)}
                  placeholder="Vd: Sữa Chua"
                  error={spyKeyword === citizenKeyword && spyKeyword !== ''}
                  helperText={spyKeyword === citizenKeyword && spyKeyword !== '' ? 'Từ khóa phải khác nhau!' : ''}
                />

                {/* Suggestions */}
                {showKeywordSuggestions && (
                  <Box sx={{ mt: 2, maxHeight: 200, overflow: 'auto' }}>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      💡 Gợi ý cặp từ khóa (click để chọn):
                    </Typography>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      {keywordSuggestions.map((pair, index) => (
                        <Button
                          key={index}
                          variant="outlined"
                          size="small"
                          onClick={() => {
                            setCitizenKeyword(pair.citizen);
                            setSpyKeyword(pair.spy);
                            setShowKeywordSuggestions(false);
                          }}
                          sx={{ 
                            justifyContent: 'flex-start',
                            textTransform: 'none',
                            px: 1.5,
                            py: 0.5
                          }}
                        >
                          <Box sx={{ display: 'flex', gap: 1, width: '100%' }}>
                            <Typography variant="body2" sx={{ flex: 1, textAlign: 'left' }}>
                              👤 {pair.citizen}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              vs
                            </Typography>
                            <Typography variant="body2" sx={{ flex: 1, textAlign: 'right' }} color="error">
                              🕵️ {pair.spy}
                            </Typography>
                          </Box>
                        </Button>
                      ))}
                    </Box>
                  </Box>
                )}
              </Paper>

              <List>
                {room.players.map((player, index) => (
                  <ListItem
                    key={player.id}
                    button={!autoSelect}
                    onClick={() => handleSelectPlayer(player.id)}
                    sx={{
                      border: 2,
                      borderColor: selectedSpies.includes(player.id) && !autoSelect ? 'error.main' : 'divider',
                      borderRadius: 1,
                      mb: 1,
                      bgcolor: selectedSpies.includes(player.id) && !autoSelect ? 'rgba(255, 0, 0, 0.1)' : 'transparent'
                    }}
                  >
                    <ListItemAvatar>
                      <Avatar sx={{ bgcolor: selectedSpies.includes(player.id) && !autoSelect ? 'error.main' : 'primary.main' }}>
                        {index + 1}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={player.name}
                      secondary={selectedSpies.includes(player.id) && !autoSelect ? '🕵️ Gián điệp' : ''}
                    />
                    {selectedSpies.includes(player.id) && !autoSelect && (
                      <Chip label="SPY" color="error" size="small" />
                    )}
                  </ListItem>
                ))}
              </List>

              <Button
                fullWidth
                variant="contained"
                size="large"
                startIcon={<PlayArrow />}
                onClick={handleStartGame}
                disabled={
                  (!autoSelect && (selectedSpies.length < 1 || selectedSpies.length > 2)) ||
                  !citizenKeyword.trim() ||
                  !spyKeyword.trim() ||
                  citizenKeyword === spyKeyword
                }
                sx={{ mt: 2 }}
              >
                Gửi vai trò cho người chơi
              </Button>
            </Paper>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  📊 Thông tin
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Typography variant="body2" paragraph>
                  <strong>Số người chơi:</strong> {room.players.length}
                </Typography>
                <Typography variant="body2" paragraph>
                  <strong>Số gián điệp:</strong> {autoSelect ? (room.players.length <= 5 ? '1-2' : '2') : selectedSpies.length}
                </Typography>
                <Typography variant="body2">
                  <strong>Thời gian thảo luận:</strong> 2 phút
                </Typography>
                <Typography variant="body2">
                  <strong>Thời gian vote:</strong> 10 giây/người
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Waiting Phase - After roles assigned, before discussion */}
      {gamePhase === 'waiting' && room.gameData && (
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <Alert severity="success" sx={{ mb: 2 }}>
              ✅ Vai trò đã được gửi cho người chơi! 
            </Alert>
            
            <Paper sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="h5" gutterBottom>
                📋 Quản trò điều khiển
              </Typography>
              <Typography variant="body1" color="text.secondary" paragraph>
                Cho từng người lần lượt mô tả từ khóa của họ.
              </Typography>
              <Typography variant="body1" color="text.secondary" paragraph>
                Sau khi người cuối cùng mô tả xong, nhấn nút bên dưới để bắt đầu thảo luận (2 phút).
              </Typography>
              
              <Button
                variant="contained"
                size="large"
                onClick={handleStartDiscussion}
                startIcon={<Timer />}
                sx={{ mt: 3, py: 2, px: 4, fontSize: '1.2rem' }}
              >
                🎙️ Bắt đầu thảo luận (2 phút)
              </Button>

              <Divider sx={{ my: 4 }} />

              {/* Show roles to admin */}
              <Box sx={{ textAlign: 'left' }}>
                <Typography variant="h6" gutterBottom>
                  👁️ God View - Vai trò
                </Typography>
                <List>
                  {room.players.map((player) => {
                    const isSpy = room.gameData.spyIds.includes(player.id);
                    const keyword = isSpy ? room.gameData.spyKeyword : room.gameData.citizenKeyword;
                    
                    return (
                      <ListItem
                        key={player.id}
                        sx={{
                          border: 2,
                          borderColor: isSpy ? 'error.main' : 'success.main',
                          borderRadius: 1,
                          mb: 1,
                          bgcolor: isSpy ? 'rgba(255,0,0,0.05)' : 'rgba(0,255,0,0.05)'
                        }}
                      >
                        <ListItemAvatar>
                          <Avatar sx={{ bgcolor: isSpy ? 'error.main' : 'success.main' }}>
                            {isSpy ? '🕵️' : '👤'}
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={player.name}
                          secondary={`Từ khóa: ${keyword}`}
                        />
                        <Chip
                          label={isSpy ? 'GIÁN ĐIỆP' : 'DÂN LÀNG'}
                          color={isSpy ? 'error' : 'success'}
                          size="small"
                        />
                      </ListItem>
                    );
                  })}
                </List>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      )}

      {/* Discussion/Voting/Result Phase */}
      {(gamePhase === 'discussion' || gamePhase === 'voting' || gamePhase === 'result') && room.gameData && (
        <Grid container spacing={2}>
          <Grid item xs={12} md={8}>
            {/* Timer */}
            {gamePhase === 'discussion' && (
              <Paper sx={{ p: 3, mb: 2, bgcolor: '#4caf50', color: 'white' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Timer />
                    <Typography variant="h6">Thảo luận</Typography>
                  </Box>
                  <Typography variant="h4">{formatTime(timeLeft)}</Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={(timeLeft / 120) * 100}
                  sx={{ height: 8, borderRadius: 1, bgcolor: 'rgba(255,255,255,0.3)' }}
                />
                <Button
                  variant="contained"
                  onClick={handleStartVotingManual}
                  sx={{ mt: 2, bgcolor: 'white', color: '#4caf50', '&:hover': { bgcolor: '#f0f0f0' } }}
                >
                  Bỏ qua - Bắt đầu vote ngay
                </Button>
              </Paper>
            )}

            {gamePhase === 'voting' && (
              <Paper sx={{ p: 3, mb: 2, bgcolor: '#ff9800', color: 'white' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                  <HowToVote />
                  <Typography variant="h6">Đang bình chọn...</Typography>
                </Box>
                <Typography variant="h4">
                  {Object.keys(votes).length} / {room.players.filter(p => !room.eliminatedPlayers.includes(p.id)).length} đã vote
                </Typography>
              </Paper>
            )}

            {/* Players List with Roles (God View) */}
            <Paper sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <Visibility />
                <Typography variant="h6">God View - Vai trò người chơi</Typography>
              </Box>
              
              <List>
                {room.players.map((player) => {
                  const isSpy = room.gameData.spyIds.includes(player.id);
                  const isEliminated = room.eliminatedPlayers.includes(player.id);
                  const keyword = isSpy ? room.gameData.spyKeyword : room.gameData.citizenKeyword;
                  const hasVoted = Object.keys(votes).includes(player.socketId);
                  const votedFor = votes[player.socketId];
                  const votedForPlayer = room.players.find(p => p.id === votedFor);

                  return (
                    <ListItem
                      key={player.id}
                      sx={{
                        border: 2,
                        borderColor: isSpy ? 'error.main' : 'success.main',
                        borderRadius: 1,
                        mb: 1,
                        opacity: isEliminated ? 0.5 : 1,
                        bgcolor: isEliminated ? 'rgba(0,0,0,0.1)' : 'transparent'
                      }}
                    >
                      <ListItemAvatar>
                        <Avatar sx={{ bgcolor: isSpy ? 'error.main' : 'success.main' }}>
                          {isSpy ? '🕵️' : '👤'}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={
                          <Box>
                            {player.name} 
                            {isEliminated && <Chip label="Đã loại" size="small" sx={{ ml: 1 }} />}
                          </Box>
                        }
                        secondary={
                          <Box>
                            <Typography variant="body2" component="span">
                              Từ khóa: <strong>{keyword}</strong>
                            </Typography>
                            {gamePhase === 'voting' && hasVoted && (
                              <Typography variant="body2" color="primary" sx={{ mt: 0.5 }}>
                                ✅ Đã vote: {votedForPlayer?.name}
                              </Typography>
                            )}
                          </Box>
                        }
                      />
                      <Chip
                        label={isSpy ? 'GIÁN ĐIỆP' : 'DÂN LÀNG'}
                        color={isSpy ? 'error' : 'success'}
                        size="small"
                      />
                    </ListItem>
                  );
                })}
              </List>
            </Paper>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card sx={{ mb: 2 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  🎯 Từ khóa hiện tại
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Box sx={{ textAlign: 'center', my: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    Dân làng:
                  </Typography>
                  <Typography variant="h5" color="success.main" sx={{ mb: 2 }}>
                    {room.gameData.citizenKeyword}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Gián điệp:
                  </Typography>
                  <Typography variant="h5" color="error.main">
                    {room.gameData.spyKeyword}
                  </Typography>
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  📊 Trạng thái
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Typography variant="body2" paragraph>
                  <strong>Vòng:</strong> {room.currentRound}
                </Typography>
                <Typography variant="body2" paragraph>
                  <strong>Còn lại:</strong> {room.players.length - room.eliminatedPlayers.length} người
                </Typography>
                <Typography variant="body2" paragraph>
                  <strong>Đã loại:</strong> {room.eliminatedPlayers.length} người
                </Typography>
                <Typography variant="body2">
                  <strong>Phase:</strong> {gamePhase}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Finished Phase */}
      {gamePhase === 'finished' && (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <EmojiEvents sx={{ fontSize: 80, color: '#ffd700', mb: 2 }} />
          <Typography variant="h3" gutterBottom>
            Game Kết Thúc!
          </Typography>
          <Button
            variant="contained"
            size="large"
            onClick={() => navigate('/')}
            sx={{ mt: 3 }}
          >
            Về trang chủ
          </Button>
        </Paper>
      )}
    </Container>
  );
}

export default AdminControl;

