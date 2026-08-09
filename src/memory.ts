enum STATUS{
    RUNNING,PENDING,CATEGORY
}

type Game = {
    challenger  :   string,
    opponent    :   string,
    lang        :   string,
    category    :   string,
    reveal      :   boolean
    channel     :   string,
    status?     :   STATUS,
    turn?       :   string,
    item?       :   string
};


const memory : {[key : string] : Game} = {};
const playerMap : {[key : string] : string}= {}; // Mapping users ids to Game UUID



function createGame(record : Game) : string {
    const uuid = crypto.randomUUID();
    record.status = STATUS.PENDING;
    record.turn = record.challenger;
    memory[uuid] = record;
    playerMap[record.challenger] = uuid;
    playerMap[record.opponent] = uuid;
    return uuid
}

function getGame(uuid : string) : Game | undefined{
    return memory[uuid] || undefined;
}

function setGameStatus(uuid:string , state : STATUS ){
    if(memory[uuid])
        memory[uuid].status = state;
}

function setGameCategory(uuid:string , item : string){
    if(memory[uuid])
        memory[uuid].category = item;
}


function setGameItem(uuid:string , item : string){
    if(memory[uuid])
        memory[uuid].item = item;
}


function updateGame(uuid : string , record : Game){
    memory[uuid] = record;
}

function deleteGame(uuid : string){
    if(!memory[uuid]) return;
    delete playerMap[memory[uuid].challenger]
    delete playerMap[memory[uuid].opponent]
    delete memory[uuid];
}

function flipTurn(uuid : string){
    const game = getGame(uuid)
    if(!game || !memory[uuid]) return;
    if(game.turn == game.challenger)
        memory[uuid].turn = game.opponent
    else
        memory[uuid].turn = game.challenger
}

function getGameFromUser(userid : string) : string | undefined{
    return playerMap[userid]
}

const GameManger = {
    createGame,
    getGame,
    updateGame,
    deleteGame,
    setGameStatus,
    getGameFromUser,
    setGameItem,
    setGameCategory,
    flipTurn,
    STATUS
}

export {GameManger}