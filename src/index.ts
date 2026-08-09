import dotenv from "dotenv"
import {Client,Events, GatewayIntentBits , MessageFlags , ButtonBuilder , ActionRowBuilder , ButtonStyle, TextChannel,GuildMember,Message} from 'discord.js'
import {setupCommands,START_COMMAND,Q_COMMAND,ANS_COMMAND} from "./commands.js"
import {GameManger} from "./memory.js"
import {getRandomCategory,checkUserCategory} from "./category.js"
import {getRandomItem} from "./item.js"
import {answerAQuestion} from "./question.js"
import {validateGuess} from "./guess.js"
dotenv.config();

async function safeDeleteMessage(message: Message | any | undefined): Promise<boolean> {
    if (!message) return false;
    try {
        await message.delete();
        return true;
    } catch (err) {
        console.log("Failed to delete message:", err);
    }
    return false;
}


const client = new Client({intents : [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
]});


(async ()=>{
    await setupCommands()
    client.login(process.env.TOKEN)
})()




client.on(Events.ClientReady,()=>console.log("client is ready!"+client.application?.id))

client.on(Events.MessageCreate, message=>{
    if(message.content == "!model")
        return message.reply(process.env.MODEL as string);
})

client.on(Events.InteractionCreate, async interaction=>{
    if(!interaction.isChatInputCommand()) return;

    if(interaction.commandName == START_COMMAND){
        if(interaction.options.get("against")?.user?.bot || interaction.options.get("against")?.user == interaction.user)
            return interaction.reply({content : "Invalid user!" , flags : MessageFlags.Ephemeral});
        
        const challenger = interaction.user.id;
        const opponent = (interaction.options.get("against")?.user?.id as string);


        if(GameManger.getGameFromUser(challenger)) 
            return interaction.reply({content : "You are already in game" , flags : MessageFlags.Ephemeral});

        if(GameManger.getGameFromUser(opponent)) 
            return interaction.reply({content : "User is already in game" , flags : MessageFlags.Ephemeral});

        const category = (interaction.options.get("category")?.value as string) ?? "";
        const uuid = GameManger.createGame({
            challenger  : challenger,
            opponent    : opponent,
            lang        : interaction.options.get("language")?.value as string,
            channel     : interaction.channelId,
            category    : category,
            reveal      : category.trim().length > 0 ? true : ((interaction.options.get("reveal")?.value as boolean) ?? true),
        })


        const confirm = new ButtonBuilder().setLabel('Confirm').setStyle(ButtonStyle.Success).setCustomId(`{"name" : "match_confirm" ,"uuid": "${uuid}"}`);
		const cancel = new ButtonBuilder().setLabel('Cancel').setStyle(ButtonStyle.Danger).setCustomId(`{"name" : "match_cancel" ,"uuid": "${uuid}"}`);
		const row = new ActionRowBuilder<ButtonBuilder>().addComponents(confirm , cancel);
        

        const message = await interaction.reply({
            content : `<@${interaction.options.get("against")?.user?.id}>!\n \`${interaction.user.displayName}\` wants to play against you!\n\n`,
            components: [row],
        })

        // timer to delete the message and the game 
        setTimeout( async ()=>{
            if( (await safeDeleteMessage(message)))
                GameManger.deleteGame(uuid);
        },parseInt(process.env.RESPONSE_TIMEOUT as string))


    }else if(interaction.commandName == Q_COMMAND || interaction.commandName == ANS_COMMAND){
        const gameUUID = GameManger.getGameFromUser(interaction.user.id)
        if(!gameUUID) return interaction.reply({content : "You're not in a game!" , flags : MessageFlags.Ephemeral});
        const game = GameManger.getGame(gameUUID);
        if(game?.status != GameManger.STATUS.RUNNING)
            return interaction.reply({content : "The game has not started yet!" , flags : MessageFlags.Ephemeral});
        if(game?.turn != interaction.user.id)   
            return interaction.reply({content : "It's not your turn!" , flags : MessageFlags.Ephemeral});

        if(interaction.commandName == Q_COMMAND)
            try{
                await interaction.deferReply();
                const question = interaction.options.get("question")?.value as string;
                const ans = await answerAQuestion(game.lang,game.category,game.item as string,question)
                GameManger.flipTurn(gameUUID);
                await interaction.editReply(`Question: \`${question}\`.\nAnswer: \`${ans["result"]}\`.\n<@${game.turn}> it's your turn now!`);
            }catch{
                await interaction.reply({content : "An error occured, try again!" , flags : MessageFlags.Ephemeral});
            }
        else if(interaction.commandName == ANS_COMMAND)
            try{
                await interaction.deferReply();
                const attempt = interaction.options.get("guess")?.value as string;
                const ans = await validateGuess(game.item as string,attempt)
                GameManger.flipTurn(gameUUID);
                if(ans["correct"]){
                    GameManger.deleteGame(gameUUID)
                    await interaction.editReply(`:white_check_mark: \`${attempt}\` for the category \`${game.category}\` is a correct guess!!\n<@${interaction.user.id}> has won the game!`);
                }else{
                    await interaction.editReply(`:x: The guess is not \`${attempt}\`.\n<@${game.turn}> it's your turn now!`);
                }
            }catch{
                try {
                    await interaction.editReply({content : "An error occured, try again!"});
                } catch {
                    await interaction.reply({content : "An error occured, try again!" , flags : MessageFlags.Ephemeral});
                }
            }
    }
})



client.on(Events.InteractionCreate, async interaction=>{
    if(!interaction.isButton()) return;
    const track = [];
    try{
        const data : {name : string , uuid : string} = JSON.parse(interaction.customId);
        const record = GameManger.getGame(data["uuid"]);
        if(!record){
            // delete the message
            interaction.reply({content : `Unexpected error`, flags : MessageFlags.Ephemeral});
            await safeDeleteMessage(interaction.message);
            return;
        }

        if(record.opponent != interaction.user.id)
            return interaction.reply({content : `Only <@${record.opponent}> can decide!`, flags : MessageFlags.Ephemeral});


        await safeDeleteMessage(interaction.message);
        if (!interaction.channel) {
            GameManger.deleteGame(data["uuid"]);
            return
        };

        if(data.name == "match_cancel"){
            GameManger.deleteGame(data["uuid"]);
            const msg = await (interaction.channel as TextChannel).send( `<@${record.challenger}>!\n \`${(interaction.member as GuildMember).nickname}\` rejected your request`);
            setTimeout(()=>{
                safeDeleteMessage(msg);
            },5000)
            return 
        }

        if(data.name == "match_confirm"){
            GameManger.setGameStatus(data.uuid,GameManger.STATUS.CATEGORY);

            const msg = await (interaction.channel as TextChannel).send({
                content: "⏳ Creating a game (checking category)...",
            });
            track.push(msg);

            var category : string;
            if(record.category.trim() != ""){
                category = record.category
                const response = await checkUserCategory(record.lang,record.category);

                console.log(response);
                if(!response["accepted"]){
                    GameManger.deleteGame(data["uuid"]);
                    const fail = await (interaction.channel as TextChannel).send( 
                        "<@" 
                        +record.challenger+
                        ">!\n`"
                        +category+ 
                        "is not accepted\nReason :"+ response["reason"]
                    );
                    setTimeout(()=>{
                        safeDeleteMessage(msg);
                        safeDeleteMessage(fail);
                    },5000)

                    return;
                }
            }else{
                // Picking random category
                category = (getRandomCategory(record.lang) as string);
            }

            GameManger.setGameCategory(data['uuid'],category);

            await msg.edit("⏳ Creating a game (picking an item in the category)...")

            const response = await getRandomItem(category);
            

            GameManger.setGameItem(data['uuid'] , response["item"])

            await safeDeleteMessage(msg);

            GameManger.setGameStatus(data['uuid'],GameManger.STATUS.RUNNING)
            await (interaction.channel as TextChannel).send(`A game between:\n\t<@${record.challenger}> vs <@${record.opponent}> has begun!\nAnd the category is \`${record.reveal ? record.category : "HIDDEN!"}.\`\nUse : \`${Q_COMMAND}\` or \`${ANS_COMMAND}\` to play.\n<@${record.turn}> it's your turn!`);

            console.log(response)
        }

    }catch(err){
        console.log(err)
        
        for(let i = 0 ; i < track.length ; i++){
            const message = track[i] as Message;
            console.log(message.content)
            await safeDeleteMessage(message);
        }

        try{
            const Unexpected = await interaction.reply("Unexpected error occured...")
            setTimeout(()=>{
                safeDeleteMessage(Unexpected);
            },5000)
        }catch(err){};    
        

        // delete the game from user ID 
        const uuid = GameManger.getGameFromUser(interaction.user.id);
        if(uuid)
            GameManger.deleteGame(uuid);
    }
})


