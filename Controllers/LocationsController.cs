using Microsoft.AspNetCore.Mvc;

namespace EcoRideAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LocationsController : ControllerBase
{
    [HttpGet]
    public IActionResult GetLocations()
    {
        var locations = new string[]
        {
            "La Terraza Main Gate",
            "Block 1 – Sampaguita St.",
            "Block 3 – Rosal St.",
            "Block 5 – Ilang-Ilang St.",
            "La Terraza Covered Court",
            "Phase 2 Entrance",
            "Basketball Court Area"
        };

        return Ok(locations);
    }
}