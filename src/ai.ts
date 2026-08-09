import {OpenRouter} from "@openrouter/sdk";
import dotenv from 'dotenv';
dotenv.config();

const openrouter = new OpenRouter({
    apiKey: process.env.API_KEY,
    appTitle : "Discord bot"
});

type Chat = [
    {
        role : "user" | "model",
        text : string
    }?
];


function createChat() : Chat{
    return [];
}

function addMessage(chat : Chat,role : "user" | "model", message : string){
    chat.push(
        {
            role : role,
            text : message
        }   
    )
}

async function getResponse(systemInstruction : string,chat : any , maxTokens=1000 ) {
    const messages = [
        { role: "system", content: systemInstruction },
        ...chat.map((msg: any) => ({
            role: msg.role === "model" ? "assistant" : "user",
            content: msg.text
        }))
    ];

    const response = await openrouter.chat.send({
        chatRequest: { 
            model : process.env.MODEL,
            messages: messages,
            maxTokens: maxTokens,
        }
    });

    return response.choices[0]?.message.content;
}

const AI = {
    createChat,addMessage,getResponse
}

export {AI};