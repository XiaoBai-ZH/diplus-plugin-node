import { ENV } from './env';

const objectToQueryString = (obj: Record<string, any>): string => {
    const params = new URLSearchParams();
    for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
            params.append(key, obj[key]);
        }
    }
    return params.toString();
};


const auth = encodeURIComponent(ENV.AUTH_KEY);

/** 发送get请求到迪加 */
export const sendToDiPlus = async (path: string, data: Record<string, any>) => {
    const response = await fetch(
        `http://localhost:8988/api/${path}?${objectToQueryString({ ...data, auth })}`,
        { method: 'GET' }
    );
    try {
        return response.json();
    } catch (error) {
        console.log('fetch error', error);
        return { success: false, msg: await response.text() };
    }
};

/** 企业微信消息推送 */
export const sendMessage = async (content: string) => {
    const response = await fetch(`http://localhost:8018/api/send_msg.php`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `text=${content}`,
    });
    return response.json();
};
