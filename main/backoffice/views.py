from django_bridge.response import Response
        
def login(request):
    return Response(
        request,
        "Login",
        {
            "message": "Login page from Django!"
        }
    )

def backoffice(request):    
    return Response(
        request,
        "Backoffice",
        {
            "message": "Backoffice page from Django!"
        }
    )