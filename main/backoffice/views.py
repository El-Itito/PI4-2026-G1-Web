from django_bridge.response import Response
        
def login(request):
    return Response(
        request,
        "Login",
        {
            "message": "Login page from Django!"
        }
    )