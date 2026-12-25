import { useMemo } from 'react';
import { FinishedScreen } from './components/FinishedScreen';
import { LandingScreen } from './components/LandingScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { RoundPlayScreen } from './components/RoundPlayScreen';
import { useGameRoom } from './hooks/useGameRoom';

export function App() {
  const initialRoomId = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('sala');
  }, []);

  const {
    playerId,
    gameState,
    isHost,
    connectionStatus,
    errorMsg,
    mySubmission,
    myVote,
    myBonusVote,
    createRoom,
    joinRoom,
    updateConfig,
    startGame,
    submitDefinition,
    forceEndWriting,
    castVote,
    forceEndVoting,
    startBonusVote,
    castBonusVote,
    forceEndBonusVote,
    nextRound,
    playAgain,
  } = useGameRoom();

  if (!gameState) {
    return (
      <LandingScreen
        initialRoomId={initialRoomId}
        connectionStatus={connectionStatus}
        errorMsg={errorMsg}
        onCreateRoom={createRoom}
        onJoinRoom={joinRoom}
      />
    );
  }

  if (gameState.phase === 'lobby') {
    return (
      <LobbyScreen
        gameState={gameState}
        isHost={isHost}
        onUpdateConfig={updateConfig}
        onStartGame={startGame}
      />
    );
  }

  if (gameState.phase === 'finished') {
    return (
      <FinishedScreen
        gameState={gameState}
        isHost={isHost}
        onPlayAgain={playAgain}
      />
    );
  }

  return (
    <RoundPlayScreen
      gameState={gameState}
      playerId={playerId}
      isHost={isHost}
      mySubmission={mySubmission}
      myVote={myVote}
      myBonusVote={myBonusVote}
      onSubmitDefinition={submitDefinition}
      onForceEndWriting={forceEndWriting}
      onCastVote={castVote}
      onForceEndVoting={forceEndVoting}
      onStartBonusVote={startBonusVote}
      onCastBonusVote={castBonusVote}
      onForceEndBonusVote={forceEndBonusVote}
      onNextRound={nextRound}
    />
  );
}

export default App;
