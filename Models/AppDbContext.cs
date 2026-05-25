using Microsoft.EntityFrameworkCore;

namespace EcoRideAPI.Models;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<RideRequest> Rides { get; set; }

    public DbSet<User> Users { get; set; }
}