using Microsoft.EntityFrameworkCore;
using EcoRideAPI.Models;

var builder = WebApplication.CreateBuilder(args);

// ✅ FIXED: Use full path for SQLite database
var dbPath = Path.Combine(Directory.GetCurrentDirectory(), "ecoride.db");
Console.WriteLine($"Database path: {dbPath}");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite($"Data Source={dbPath}"));

builder.Services.AddControllers();
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll",
        builder => builder.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader());
});

var app = builder.Build();

// ✅ FIXED: Ensure database is created and migrated
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    try
    {
        db.Database.EnsureDeleted(); // Optional: Delete existing DB
        db.Database.EnsureCreated(); // Create fresh DB
        Console.WriteLine("Database created successfully!");

        // ✅ Add some test data if empty
        if (!db.Users.Any())
        {
            Console.WriteLine("Adding test users...");
            db.Users.AddRange(
                new User { Name = "Juan Dela Cruz", Email = "juan@ecoride.com", Phone = "09123456789", PasswordHash = "123456", Role = "passenger", IsVerified = true, IsOnline = false, CreatedAt = DateTime.Now },
                new User { Name = "Mark Santos", Email = "mark@ecoride.com", Phone = "09876543210", PasswordHash = "123456", Role = "rider", IsVerified = true, IsOnline = true, CreatedAt = DateTime.Now },
                new User { Name = "Admin User", Email = "admin@ecoride.com", Phone = "09123456788", PasswordHash = "admin123", Role = "admin", IsVerified = true, IsOnline = true, CreatedAt = DateTime.Now }
            );
            db.SaveChanges();
            Console.WriteLine($"Added {db.Users.Count()} users");
        }

        if (!db.Rides.Any())
        {
            Console.WriteLine("Adding test rides...");
            db.Rides.AddRange(
                new RideRequest { Pickup = "La Terraza Main Gate", Dropoff = "Block 3 – Rosal St.", UserId = 1, Status = "Completed", Fare = 15, RequestedAt = DateTime.Now.AddDays(-1) },
                new RideRequest { Pickup = "Block 5 – Ilang-Ilang St.", Dropoff = "La Terraza Main Gate", UserId = 1, Status = "Completed", Fare = 12, RequestedAt = DateTime.Now.AddDays(-2) },
                new RideRequest { Pickup = "La Terraza Covered Court", Dropoff = "Phase 2 Entrance", UserId = 1, Status = "Cancelled", Fare = 18, RequestedAt = DateTime.Now.AddDays(-3) }
            );
            db.SaveChanges();
            Console.WriteLine($"Added {db.Rides.Count()} rides");
        }
    }
    catch (Exception ex)
    {
        Console.WriteLine($"Database error: {ex.Message}");
    }
}

app.UseCors("AllowAll");
// app.UseHttpsRedirection(); // ✅ Comment this out for local testing
app.MapControllers();

app.Run();