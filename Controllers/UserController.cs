using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using EcoRideAPI.Models;

namespace EcoRideAPI.Controllers;

public class RegisterDto
{
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Password { get; set; } = "";
    public string Role { get; set; } = "passenger";
}

public class LoginDto
{
    public string Email { get; set; } = "";
    public string Password { get; set; } = "";
}

[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ILogger<UsersController> _logger;

    public UsersController(AppDbContext db, ILogger<UsersController> logger)
    {
        _db = db;
        _logger = logger;
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterDto body)
    {
        try
        {
            _logger.LogInformation($"Registering user: {body.Email}");

            if (string.IsNullOrWhiteSpace(body.Email) || string.IsNullOrWhiteSpace(body.Password))
                return BadRequest(new { message = "Email and password are required." });

            var exists = await _db.Users.AnyAsync(u => u.Email == body.Email);
            if (exists)
                return BadRequest(new { message = "Email already registered." });

            var user = new User
            {
                Name = string.IsNullOrWhiteSpace(body.Name) ? body.Email.Split('@')[0] : body.Name,
                Email = body.Email,
                Phone = body.Phone,
                PasswordHash = body.Password,
                Role = body.Role,
                IsVerified = true,
                IsOnline = false,
                CreatedAt = DateTime.Now
            };

            _db.Users.Add(user);
            await _db.SaveChangesAsync();

            _logger.LogInformation($"User registered with ID: {user.Id}");

            return Ok(new { message = "Registered successfully!", user });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error registering user");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto body)
    {
        try
        {
            _logger.LogInformation($"Login attempt: {body.Email}");

            var user = await _db.Users
                .FirstOrDefaultAsync(u =>
                    (u.Email == body.Email || u.Phone == body.Email)
                    && u.PasswordHash == body.Password);

            if (user == null)
            {
                _logger.LogWarning($"Login failed for: {body.Email}");
                return Unauthorized(new { message = "Invalid email/phone or password." });
            }

            _logger.LogInformation($"Login successful for: {user.Email}");
            return Ok(new { message = "Login successful!", user });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during login");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpGet("all")]
    public async Task<IActionResult> GetAllUsers()
    {
        try
        {
            var users = await _db.Users.ToListAsync();
            return Ok(users);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting users");
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpPost("toggle-online/{userId}")]
    public async Task<IActionResult> ToggleOnline(int userId, [FromBody] bool isOnline)
    {
        try
        {
            var user = await _db.Users.FindAsync(userId);
            if (user == null)
                return NotFound(new { message = "User not found." });

            user.IsOnline = isOnline;
            await _db.SaveChangesAsync();

            return Ok(new { message = "Status updated.", isOnline = user.IsOnline });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error toggling online status");
            return StatusCode(500, new { message = ex.Message });
        }
    }
}