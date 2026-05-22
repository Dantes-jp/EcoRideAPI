using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using EcoRideAPI.Models;

namespace EcoRideAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RidesController : ControllerBase
{
    private readonly AppDbContext _db;

    public RidesController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet("request")]
    public async Task<IActionResult> RequestRide(string pickup, string dropoff, int userId)
    {
        var newRide = new RideRequest
        {
            Pickup = pickup,
            Dropoff = dropoff,
            UserId = userId,
            Status = "Pending",
            RequestedAt = DateTime.Now,
            Fare = CalculateFare(pickup, dropoff)
        };

        _db.Rides.Add(newRide);
        await _db.SaveChangesAsync();

        return Ok(newRide);
    }
    [HttpGet("history/{userId}")]
    public async Task<IActionResult> GetRideHistory(int userId)
    {
        var userRides = await _db.Rides
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.RequestedAt)
            .ToListAsync();
        return Ok(userRides);
    }

    [HttpGet("pending")]
    public async Task<IActionResult> GetPendingRides()
    {
        var pendingRides = await _db.Rides
            .Where(r => r.Status == "Pending")
            .ToListAsync();
        return Ok(pendingRides);
    }

    [HttpGet("accept/{rideId}")]
    public async Task<IActionResult> AcceptRide(int rideId)
    {
        var ride = await _db.Rides.FindAsync(rideId);

        if (ride == null)
            return NotFound(new { message = "Ride not found" });

        if (ride.Status != "Pending")
            return BadRequest(new { message = "This ride is no longer available" });

        ride.Status = "Accepted";
        await _db.SaveChangesAsync();

        return Ok(new { message = "Ride accepted successfully!", ride });
    }

    [HttpGet("complete/{rideId}")]
    public async Task<IActionResult> CompleteRide(int rideId)
    {
        var ride = await _db.Rides.FindAsync(rideId);

        if (ride == null)
            return NotFound(new { message = "Ride not found" });

        if (ride.Status != "Accepted")
            return BadRequest(new { message = "Only accepted rides can be completed" });

        ride.Status = "Completed";
        await _db.SaveChangesAsync();

        return Ok(new { message = "Ride completed successfully!", ride });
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