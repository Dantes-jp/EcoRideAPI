using Microsoft.AspNetCore.Mvc;

namespace EcoRideAPI.Controllers;

[ApiController]
[Route("api/test")]
public class TestController : ControllerBase
{
    [HttpGet]
    public string Hello()
    {
        return "API is working!";
    }
}