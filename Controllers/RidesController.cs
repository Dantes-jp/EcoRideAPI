using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using EcoRideAPI.Models;

namespace EcoRideAPI.Controllers;

public class RideRequestDto
{
    public string Pickup { get; set; } = "";
    public string Dropoff { get; set; } = "";
    public int UserId { get; set; }
}

[ApiController]
[Route("api/[controller]")]
public class RidesController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ILogger<RidesController> _logger;

    public RidesController(AppDbContext db, ILogger<RidesController> logger)
    {
        _db = db;
        _logger = logger;
    }

    [HttpPost("request")]
    public async Task<IActionResult> RequestRide([FromBody] RideRequestDto body)
    {
        try
        {
            _logger.LogInformation($"Received ride request: Pickup={body.Pickup}, Dropoff={body.Dropoff}, UserId={body.UserId}");

            if (string.IsNullOrWhiteSpace(body.Pickup) || string.IsNullOrWhiteSpace(body.Dropoff))
                return BadRequest(new { message = "Pickup and dropoff are required." });

            var newRide = new RideRequest
            {
                Pickup = body.Pickup,
                Dropoff = body.Dropoff,
                UserId = body.UserId,
                Status = "Pending",
                RequestedAt = DateTime.Now,
                Fare = CalculateFare(body.Pickup, body.Dropoff)
            };

            _db.Rides.Add(newRide);
            await _db.SaveChangesAsync();

            _logger.LogInformation($"Ride created with ID: {newRide.Id}");

            return Ok(newRide);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating ride");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpGet("history/{userId}")]
    public async Task<IActionResult> GetRideHistory(int userId)
    {
        try
        {
            var userRides = await _db.Rides
                .Where(r => r.UserId == userId)
                .OrderByDescending(r => r.RequestedAt)
                .ToListAsync();

            return Ok(userRides);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting ride history");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpGet("all")]
    public async Task<IActionResult> GetAllRides()
    {
        try
        {
            var allRides = await _db.Rides
                .OrderByDescending(r => r.RequestedAt)
                .ToListAsync();

            return Ok(allRides);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting all rides");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpGet("pending")]
    public async Task<IActionResult> GetPendingRides()
    {
        try
        {
            var pendingRides = await _db.Rides
                .Where(r => r.Status == "Pending")
                .ToListAsync();

            return Ok(pendingRides);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting pending rides");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpPost("accept/{rideId}")]
    public async Task<IActionResult> AcceptRide(int rideId)
    {
        try
        {
            var ride = await _db.Rides.FindAsync(rideId);

            if (ride == null)
                return NotFound(new { message = "Ride not found" });

            if (ride.Status != "Pending")
                return BadRequest(new { message = "This ride is no longer available" });

            ride.Status = "Accepted";
            await _db.SaveChangesAsync();

            _logger.LogInformation($"Ride {rideId} accepted");

            return Ok(new { message = "Ride accepted successfully!", ride });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error accepting ride");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpPost("complete/{rideId}")]
    public async Task<IActionResult> CompleteRide(int rideId)
    {
        try
        {
            var ride = await _db.Rides.FindAsync(rideId);

            if (ride == null)
                return NotFound(new { message = "Ride not found" });

            if (ride.Status != "Accepted")
                return BadRequest(new { message = "Only accepted rides can be completed" });

            ride.Status = "Completed";
            await _db.SaveChangesAsync();

            _logger.LogInformation($"Ride {rideId} completed");

            return Ok(new { message = "Ride completed successfully!", ride });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error completing ride");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    private decimal CalculateFare(string pickup, string dropoff)
    {
        if (pickup.Contains("Gate") && dropoff.Contains("Block"))
            return 15;
        else if (pickup.Contains("Block") && dropoff.Contains("Gate"))
            return 15;
        else if (pickup.Contains("Court") || dropoff.Contains("Court"))
            return 20;
        else
            return 12;
    }
}