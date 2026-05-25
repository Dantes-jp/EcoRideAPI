using System.ComponentModel.DataAnnotations;

namespace EcoRideAPI.Models;

public class User
{
    [Key]  // ← add this
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Role { get; set; } = ""; // passenger, rider, admin
    public string PasswordHash { get; set; } = "";
    public bool IsOnline { get; set; } = false;
    public bool IsVerified { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.Now;
}