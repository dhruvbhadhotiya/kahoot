# QuizBlitz Socket.io contract

## Handshake

```js
// Player
io(SOCKET_URL, {
  auth: { role: 'player', gameId: '<gameId>', playerToken: '<raw token from join>' },
})

// Host (JWT + game ownership verified server-side)
io(SOCKET_URL, {
  auth: { role: 'host', token: '<jwt>', gameId: '<gameId>' },
})
```

Handshake failures emit `connect_error` with a JSON message:

```json
{ "code": "GAME_ENDED", "message": "This game has ended." }
```

## Rooms

| Room | Members | Purpose |
|---|---|---|
| `game:<gameId>` | host + players | Broadcasts: question, reveal, leaderboard, podium |
| `game:<gameId>:host` | host sockets | Host-only answer key, throttled counter |
| `player:<playerId>` | that player's sockets | Personal result/final rank only |

The last socket wins for a player; older sockets receive `session:replaced` and are disconnected.

## Events

| Event | Direction | Payload | Notes |
|---|---|---|---|
| `player:connect` | C→S | ack callback | Returns the full player snapshot |
| `player:sync` | C→S | ack callback | Same snapshot on demand |
| `player:state` | S→player | snapshot | Sent on connection/reconnect |
| `host:sync` | C→S | ack callback | Host snapshot on demand |
| `host:state` | S→host | snapshot | Sent on connection/reconnect; includes the answer key |
| `lobby:players` | S→all | `{players:[{playerId,nickname,teamId,connected}],count,locked}` | Batched to 1 per **500 ms** |
| `question:show` | S→host / S→players | `{index,total,type,text?,imageUrl?,options:[{id,text}],slider?,timeLimitSec,releasedAt,serverNow,remainingMs}` | Host gets full content. Players get the same payload with `text`/`imageUrl` **omitted** unless the host enabled `showQuestionToPlayers`. **Never** contains `isCorrect` or accepted answers |
| `question:host` | S→host | `question:show` + `{correctIds,correctValue,tolerance,acceptedAnswers,explanation}` | Answer key for the projector |
| `question:time` | S→all | `{index,releasedAt,serverNow,remainingMs}` | Re-sync after pause/resume |
| `answer:submit` | C→S | `{questionIndex,optionIds?,text?,sliderValue?,rttMs?,clientElapsedMs?}` | Ack below |
| `answer:ack` | S→player (ack) | `{accepted:true}` or `{accepted:false,code,message}` | `ANSWER_WINDOW_CLOSED`, `ALREADY_ANSWERED`, `GAME_PAUSED`, `INVALID_ANSWER`, `RATE_LIMITED` |
| `answer:count` | S→host | `{answered,total,connected}` | Throttled to 1 per **250 ms** |
| `question:reveal` | S→all | `{index,correctIds,correctValue?,tolerance?,acceptedAnswers,explanation,distribution,answeredCount,correctCount,accuracy,avgResponseMs}` | Distribution per option / slider bucket / top text answers |
| `answer:result` | S→player | `{correct,points,streakBonus,totalScore,streak,rank,answered,responseMs,ratio,qIndex,total}` | Personal; correct is `null` for polls |
| `leaderboard` | S→all | `{top:[{rank,playerId,nickname,score,delta,teamId}],teams:[...],total}` | Top 5 + team averages |
| `game:podium` | S→all | `{top3:[...],teams:[...],totalPlayers}` | |
| `player:final` | S→player | `{rank,score,correctCount,accuracy}` | Final rank |
| `game:settings` | S→all | `{showQuestionToPlayers}` | Host toggles whether the question text/image is shown on student screens |
| `question:content` | S→players | `{index,text,imageUrl}` (`null` when hidden) | Sent when the host toggles visibility during an open question |
| `game:paused` / `game:resumed` | S→all | `{reason}` / `{}` | Timer frozen/shifted |
| `player:kicked` | S→player | `{reason}` | Followed by disconnect |
| `session:replaced` | S→old socket | `{reason}` | Duplicate tab/device |
| `game:ended` | S→all | `{gameId,reason}` | Host ended |
| `ping:app` | C→S | `{t0}` ack `{t0,serverNow}` | RTT for latency compensation every 5 s |
| `app:error` | S→any | `{code,message}` | Non-fatal server errors |

Host controls: `host:start`, `host:next`, `host:skip`, `host:end`, `host:lock` (`{locked}`), `host:set-question-visibility` (`{showQuestionToPlayers}`), `host:kick` (`{playerId}`), `host:pause`, `host:resume`. They use ack callbacks: `{ok:true,data}` / `{ok:false,code,message}`. Both `host:state` and `player:state` snapshots include `game.showQuestionToPlayers` (default `false`).

## Scoring fairness

- Response time = `serverReceivedAt - releasedAt - min(rtt,2000)/2`, clamped to the question window. The phone clock is never used.
- Answers are memory-only and acked immediately; MongoDB is written once per question at REVEAL.
- Late answers (after `timeLimit + ANSWER_GRACE_MS`) are rejected even if the client thinks time remains.
- Player `question:show` and snapshots strip `isCorrect`, `acceptedAnswers`, and slider `correctValue`/`tolerance` before REVEAL.
- With 300 players: lobby list ≤2/s, answer count ≤4/s, one leaderboard broadcast, one small personal result per phone.
