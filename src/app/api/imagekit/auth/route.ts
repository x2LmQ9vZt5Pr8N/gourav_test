
import { NextResponse } from 'next/server';
import ImageKit from 'imagekit';

export async function GET(request: Request) {
    try {
        const publicKey = process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY;
        const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
        const urlEndpoint = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT;

        if (!publicKey || !privateKey || !urlEndpoint) {
            return new NextResponse("ImageKit credentials are not configured.", { status: 500 });
        }

        const imagekit = new ImageKit({
            publicKey,
            privateKey,
            urlEndpoint,
        });

        const authenticationParameters = imagekit.getAuthenticationParameters();
        return NextResponse.json(authenticationParameters);
    } catch (error) {
        console.error("Error getting ImageKit authentication parameters:", error);
        return new NextResponse("Server configuration error.", { status: 500 });
    }
}
