import Cookies from "js-cookie";


export default function BackofficeView() {

    const username = Cookies.get('token');

    console.log("Token:", Cookies.get()); // Log the token value to the console

    return (
        <div>
            {username}
        </div>
    );
}