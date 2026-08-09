import dotenv from 'dotenv'
import { REST, Routes } from 'discord.js';
dotenv.config();

const START_COMMAND = "play"
const Q_COMMAND = "ask"
const ANS_COMMAND = "answer"

const commands = [
    {
        name: START_COMMAND,
        description: 'Start a game',
        options :[
            {
                type : 6, // USER
                name : "against",
                description : "The player you want to play against.",
                required: true
            },
            {
                type: 3, // string
                name: "language",
                description : "The Language you want to play with.",
                max_length : 10,
                required : true,
                choices : [
                    {
                        name : "العربية",
                        value : "arabic"
                    },
                    {
                        name: "English",
                        value : "english"
                    }
                ]
            },
            {
                type: 3, // string
                name: "category",
                description : "The category you want to play.",
                max_length : 20
            },
            {
                type: 5, // boolean
                name: "reveal",
                description : "Weather to reveal the category when the game start or not ",
            },
        ]
    },
    {
        name : Q_COMMAND,
        description : "Ask in your game",
        options : [
            {
                type: 3, // string
                name: "question",
                description : "The question you want to ask.",
                required : true,
                max_length : 30,
            }
        ]
    },
    {
        name : ANS_COMMAND,
        description : "Try to guess!",
        options : [
            {
                type: 3, // string
                name: "guess",
                description : "The guess you want to send.",
                required : true,
                max_length : 15,
            }
        ]
    }
];

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN as string);

async function setupCommands(){
    console.log('Started refreshing application (/) commands.');

    const resp = await rest.put(Routes.applicationCommands(process.env.CLIENT_ID as string), { body: commands });
    console.log(resp);

    console.log('Successfully reloaded application (/) commands.');
}

export {setupCommands , START_COMMAND , Q_COMMAND , ANS_COMMAND}